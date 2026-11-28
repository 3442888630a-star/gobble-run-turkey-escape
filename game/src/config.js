// Tuning constants, 3D world dimensions, and farm-dusk palette.

export const STEP = 1 / 60;

// 3D track geometry (metres; turkey stays near z = 0, faces -z)
export const LANE_POSITIONS = [-1.7, 0, 1.7];
export const LANE_WIDTH = 1.7;
export const TRACK_WIDTH = 5.8;
export const Z_SPAWN = -150;
export const Z_DESPAWN = 14;

// Gameplay tuning
export const GOAL_DISTANCE = 1000;
export const MAX_LIVES = 3;
export const GAP_START = 15.0;
export const GAP_MAX = 22.0;
export const GAP_CREEP_BASE = 0.56;
export const GAP_CREEP_SCALE = 0.34;
export const GAP_HIT_SURGE = 4.6;
export const GAP_CORN_PUSH = 1.5;
export const GAP_DODGE_PUSH = 0.08;

export const BASE_SPEED = 13.0;
export const MAX_SPEED = 28.0;
export const LANE_SWITCH_SPEED = 11.5;

export const LEVELS = [
  { level: 1, name: 'FARM', startDist: 0, endDist: 350, waveMin: 27, waveMax: 34 },
  { level: 2, name: 'MARKET TOWN', startDist: 350, endDist: 700, waveMin: 20, waveMax: 27 },
  { level: 3, name: 'FOREST EDGE', startDist: 700, endDist: 1000, waveMin: 16, waveMax: 22 },
];

export const SPEED_KEYFRAMES = [
  [0, 13.0],
  [350, 18.5],
  [700, 23.5],
  [1000, 28.0],
];

// Jump & slide physics (apex ~1.68 m, fence height 0.95 m)
export const JUMP_VELOCITY = 10.6;
export const GRAVITY = 36.0;
export const GRAVITY_RISE_SCALE = 0.92;
export const GRAVITY_FALL_SCALE = 1.12;
export const DUCK_DURATION = 0.64;
export const INVULN_DURATION = 1.35;

// Tilt spring (matches v1 spec: gain 0.075, spring 140, damping exp(-11dt), clamp +-0.5)
export const TILT_GAIN = 0.075;
export const TILT_SPRING = 140;
export const TILT_DAMPING = 11;
export const TILT_CLAMP = 0.5;

export const SCORE_DIST_RATE = 10;
export const SCORE_CORN = 100;
export const SCORE_DODGE = 35;
export const SCORE_NEARMISS = 25;

// Collision tolerances (in metres)
export const HIT_Z_RANGE = 0.72;
export const FENCE_CLEAR_Y = 0.95;
export const GANTRY_CLEAR_Y = 0.72;
export const KNIFE_HIT_Z_RANGE = 0.85;
export const KNIFE_CLEAR_Y = 1.15;
export const KNIFE_WARN_DURATION = 0.85;
export const KNIFE_FALL_DURATION = 0.16;
export const KNIFE_STUCK_DURATION = 0.6;

export const LEVEL_THEMES = [
  {
    name: 'FARM',
    sunColor: 0xffb36b,
    sunIntensity: 1.35,
    hemiSky: 0x8a6bbf,
    hemiGround: 0x4a2c1a,
    hemiIntensity: 0.85,
    fogColor: 0xd97343,
    fogNear: 40,
    fogFar: 150,
    skyTop: '#2c1a4d',
    skyMid: '#8c354f',
    skyHorizon: '#ff9a3c',
  },
  {
    name: 'MARKET TOWN',
    sunColor: 0xcf9a6a,
    sunIntensity: 1.15,
    hemiSky: 0x5a5f9e,
    hemiGround: 0x3a2a20,
    hemiIntensity: 0.8,
    fogColor: 0x6a5a8c,
    fogNear: 34,
    fogFar: 135,
    skyTop: '#1d2148',
    skyMid: '#684360',
    skyHorizon: '#e2703a',
  },
  {
    name: 'FOREST EDGE',
    sunColor: 0x8fa3cc,
    sunIntensity: 0.85,
    hemiSky: 0x3d4a6b,
    hemiGround: 0x1f2a1a,
    hemiIntensity: 0.7,
    fogColor: 0x2c3a4a,
    fogNear: 26,
    fogFar: 115,
    skyTop: '#0d1430',
    skyMid: '#263253',
    skyHorizon: '#4a5a7a',
  },
];

export const PALETTE = {
  // Dusk sky & fog
  skyTop: '#160d2e',
  skyUpper: '#3c1e4f',
  skyMid: '#7d2f4e',
  skyLow: '#c9563c',
  skyHorizon: '#e87f44',
  sunCore: '#fff3c4',
  sunGlow: '#ff963b',
  fogColor: 0xd97343,

  // Horizon silhouettes
  hillFar: 0x32183a,
  hillNear: 0x231029,
  barnSilhouette: 0x240f1e,
  forestDark: 0x16241b,
  forestMid: 0x213a26,
  forestLight: 0x365732,

  // Ground & track
  fieldDark: 0x2b1918,
  fieldLight: 0x3c241e,
  trackDirt: 0x7c4b2b,
  trackRut: 0x56301a,
  grassEdge: 0x3d5426,

  // Obstacles & props
  woodDark: 0x4a2511,
  woodMid: 0x7c431f,
  woodLight: 0xa96231,
  railWhite: 0xe8dcc8,
  hayGold: 0xd49a3a,
  hayShade: 0x96651c,
  pumpkinOrange: 0xd9621c,
  pumpkinStem: 0x3f5e24,
  ovenBody: 0x9e241d,
  ovenTrim: 0x2b2428,
  ovenGlow: 0xff8c24,
  cleaverSteel: 0xdbe5ec,
  cleaverEdge: 0xffffff,
  cornGold: 0xffd33d,
  cornHighlight: 0xfff29c,
  cornHusk: 0x488a34,

  // Turkey
  turkeyBody: 0x6e3b22,
  turkeyBelly: 0x8d4626,
  turkeyWing: 0x522814,
  turkeyHead: 0x7f9bb3,
  turkeyWattle: 0xd92b2b,
  turkeyBeak: 0xf5a623,
  turkeyLegs: 0xe88b25,
  tailAmber: 0xe8932c,
  tailRust: 0xb53d1c,
  tailTeal: 0x287a6b,
  tailCream: 0xf5dfb8,

  // Farmer Hank
  farmerCoat: 0x1d1118,
  farmerSkin: 0x3a2420,
  farmerHat: 0x241219,
  farmerNet: 0xcfd9df,
  farmerEye: 0xffdf6b,
};
