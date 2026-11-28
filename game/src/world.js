// Pure 3D simulation state and fixed-timestep step function (zero DOM or Three.js dependencies).
import {
  BASE_SPEED,
  DUCK_DURATION,
  FENCE_CLEAR_Y,
  GANTRY_CLEAR_Y,
  GAP_CORN_PUSH,
  GAP_CREEP_BASE,
  GAP_CREEP_SCALE,
  GAP_DODGE_PUSH,
  GAP_HIT_SURGE,
  GAP_MAX,
  GAP_START,
  GOAL_DISTANCE,
  GRAVITY,
  GRAVITY_FALL_SCALE,
  GRAVITY_RISE_SCALE,
  HIT_Z_RANGE,
  INVULN_DURATION,
  JUMP_VELOCITY,
  KNIFE_CLEAR_Y,
  KNIFE_FALL_DURATION,
  KNIFE_HIT_Z_RANGE,
  KNIFE_STUCK_DURATION,
  KNIFE_WARN_DURATION,
  LANE_POSITIONS,
  LANE_SWITCH_SPEED,
  LEVELS,
  MAX_LIVES,
  MAX_SPEED,
  PALETTE,
  SCORE_CORN,
  SCORE_DIST_RATE,
  SCORE_DODGE,
  SCORE_NEARMISS,
  SPEED_KEYFRAMES,
  STEP,
  TILT_CLAMP,
  TILT_DAMPING,
  TILT_GAIN,
  TILT_SPRING,
  Z_DESPAWN,
  Z_SPAWN,
} from './config.js';
import { createRng } from './random.js';

export function getSpeedForDistance(distance) {
  const d = Math.max(0, Math.min(GOAL_DISTANCE, distance));
  for (let i = 0; i < SPEED_KEYFRAMES.length - 1; i++) {
    const [d0, s0] = SPEED_KEYFRAMES[i];
    const [d1, s1] = SPEED_KEYFRAMES[i + 1];
    if (d <= d1) {
      const t = (d - d0) / (d1 - d0);
      return s0 + (s1 - s0) * t;
    }
  }
  return SPEED_KEYFRAMES[SPEED_KEYFRAMES.length - 1][1];
}

export function getLevelForDistance(distance) {
  if (distance >= LEVELS[2].startDist) return LEVELS[2];
  if (distance >= LEVELS[1].startDist) return LEVELS[1];
  return LEVELS[0];
}

export function createWorld(seed = 1) {
  const rng = createRng(seed);
  const world = {
    seed: rng.seed,
    rng,
    phase: 'title', // 'title' | 'playing' | 'won' | 'lost'
    ticks: 0,
    elapsed: 0,
    runTime: 0,
    distance: 0,
    level: 1,
    levelName: LEVELS[0].name,
    score: 0,
    distScoreAccum: 0,
    cornCount: 0,
    dodges: 0,
    lives: MAX_LIVES,
    farmerGap: GAP_START,
    speed: BASE_SPEED,
    spawnDistAccum: 18.0,
    knifeTimer: 0,
    nextEntityId: 1,
    shakeTimer: 0,
    shakeAmp: 0,
    gobbleStreak: 0,
    events: [],

    turkey: makeTurkeyState(),
    farmer: makeFarmerState(GAP_START),

    entities: [],
    particles: [],
  };

  return world;
}

function makeTurkeyState() {
  return {
    lane: 0,
    visualLane: 0,
    laneVel: 0,
    y: 0,
    vy: 0,
    grounded: true,
    duckTimer: 0,
    invulnTimer: 0,
    landTimer: 0,
    runPhase: 0,
    wingPhase: 0,
    tilt: 0,
    tiltVel: 0,
    hitFlash: 0,
    dustAccum: 0,
    lastStepDistance: 0,
  };
}

function makeFarmerState(visualGap) {
  return {
    runPhase: 0,
    surgeTimer: 0,
    visualGap,
    visualLane: 0,
    swooshPhase: 0,
  };
}

export function startRun(world, seedOverride = null) {
  const seed = seedOverride !== null ? seedOverride : world.seed;
  world.rng = createRng(seed);
  world.seed = world.rng.seed;
  world.phase = 'playing';
  world.ticks = 0;
  world.elapsed = 0;
  world.runTime = 0;
  world.distance = 0;
  world.level = 1;
  world.levelName = LEVELS[0].name;
  world.score = 0;
  world.distScoreAccum = 0;
  world.cornCount = 0;
  world.dodges = 0;
  world.lives = MAX_LIVES;
  world.farmerGap = GAP_START;
  world.speed = BASE_SPEED;
  world.spawnDistAccum = 14.0;
  world.knifeTimer = 0;
  world.nextEntityId = 1;
  world.shakeTimer = 0;
  world.shakeAmp = 0;
  world.gobbleStreak = 0;
  world.events.push({ type: 'gobble' });

  world.turkey = makeTurkeyState();
  // Hank starts right behind the turkey and falls back over the first ~2.5s
  world.farmer = makeFarmerState(2.2);

  world.entities = [];
  world.particles = [];

  // Seed initial horizon waves so the track feels alive immediately on start
  spawnWaveAt(world, -55);
  spawnWaveAt(world, -95);
  spawnWaveAt(world, -135);
}

function addEntity(world, props) {
  world.entities.push({
    id: world.nextEntityId++,
    passed: false,
    hit: false,
    bobPhase: world.rng.range(0, Math.PI * 2),
    ...props,
  });
}

function addCornLine(world, lane, startZ, count, spacing = 2.4, worldY = 0.55) {
  for (let i = 0; i < count; i++) {
    addEntity(world, {
      type: 'corn',
      lane,
      z: startZ - i * spacing,
      worldY,
    });
  }
}

function addCornArc(world, lane, centerZ, count = 5, spanZ = 5.4, peakY = 1.6) {
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1..1
    const y = 0.58 + (1 - u * u) * (peakY - 0.58);
    addEntity(world, {
      type: 'corn',
      lane,
      z: centerZ + u * (spanZ * 0.5),
      worldY: y,
    });
  }
}

function spawnWave(world) {
  spawnWaveAt(world, Z_SPAWN);
}

function spawnWaveAt(world, spawnZ) {
  const rng = world.rng;
  const spawnDist = world.distance - spawnZ;
  const lvlCfg = getLevelForDistance(spawnDist);
  const lvl = lvlCfg.level;
  const lanes = [-1, 0, 1];
  const roll = rng.next();

  // Every wave guarantees at least one survivable path (jumpable, slideable, or open lane).
  if (lvl === 1) {
    // LEVEL 1 "FARM": teaching pace — fence, low_oven, corn lines/arcs only; max a single fence pair.
    if (roll < 0.42) {
      const type = rng.chance(0.62) ? 'fence' : 'low_oven';
      const laneA = rng.pick(lanes);
      addEntity(world, { type, lane: laneA, z: spawnZ });
      if (rng.chance(0.75)) {
        addCornArc(world, laneA, spawnZ, 5, 5.2, 1.58);
      } else {
        const openLane = rng.pick(lanes.filter((l) => l !== laneA));
        addCornLine(world, openLane, spawnZ + 2.6, 4, 2.3, 0.55);
      }
    } else if (roll < 0.72) {
      // Single fence pair (2 lanes), 3rd lane open with optional corn trail
      const openLane = rng.pick(lanes);
      for (const l of lanes) {
        if (l !== openLane) {
          addEntity(world, { type: rng.chance(0.65) ? 'fence' : 'low_oven', lane: l, z: spawnZ });
        }
      }
      if (rng.chance(0.7)) {
        addCornLine(world, openLane, spawnZ + 2.8, 4, 2.3, 0.55);
      }
    } else {
      // Corn line/arc corridor with an optional single flanking fence/low_oven
      const cornLane = rng.pick(lanes);
      if (rng.chance(0.5)) {
        addCornLine(world, cornLane, spawnZ + 3.0, 5, 2.3, 0.55);
      } else {
        addCornArc(world, cornLane, spawnZ, 5, 5.2, 1.58);
      }
      if (rng.chance(0.75)) {
        const flankLane = rng.pick(lanes.filter((l) => l !== cornLane));
        addEntity(world, { type: rng.chance(0.6) ? 'fence' : 'low_oven', lane: flankLane, z: spawnZ - 1.2 });
      }
    }
  } else if (lvl === 2) {
    // LEVEL 2 "MARKET TOWN": adds big_oven, hay_cart, gantry, and combo waves (always survivable)
    if (roll < 0.22) {
      // Double fence/low_oven + corn trail in the safe lane
      const safeLane = rng.pick(lanes);
      for (const l of lanes) {
        if (l !== safeLane) {
          addEntity(world, { type: rng.chance(0.6) ? 'fence' : 'low_oven', lane: l, z: spawnZ });
        }
      }
      addCornLine(world, safeLane, spawnZ + 3.0, 4, 2.3, 0.55);
    } else if (roll < 0.48) {
      // Gantry wave (1-2 lanes, or full 3-lane bar) + ground corn underneath
      const multi = rng.next();
      if (multi < 0.25) {
        for (const l of lanes) {
          addEntity(world, { type: 'gantry', lane: l, z: spawnZ });
        }
        addCornLine(world, rng.pick(lanes), spawnZ + 2.8, 4, 2.2, 0.5);
      } else if (multi < 0.55) {
        const openLane = rng.pick(lanes);
        for (const l of lanes) {
          if (l !== openLane) addEntity(world, { type: 'gantry', lane: l, z: spawnZ });
        }
        const cornLane = rng.pick(lanes.filter((l) => l !== openLane));
        addCornLine(world, cornLane, spawnZ + 2.4, 3, 2.3, 0.5);
      } else {
        const gLane = rng.pick(lanes);
        addEntity(world, { type: 'gantry', lane: gLane, z: spawnZ });
        const blockerLane = rng.pick(lanes.filter((l) => l !== gLane));
        addEntity(world, { type: rng.chance(0.5) ? 'big_oven' : 'hay_cart', lane: blockerLane, z: spawnZ });
        addCornLine(world, gLane, spawnZ + 2.4, 3, 2.3, 0.5);
      }
    } else if (roll < 0.80) {
      // Full-block + fence on another lane (safe 3rd lane) or 1-2 blockers with safe corn trail
      const blockerType = rng.chance(0.52) ? 'big_oven' : 'hay_cart';
      const laneA = rng.pick(lanes);
      addEntity(world, { type: blockerType, lane: laneA, z: spawnZ });
      const remaining = lanes.filter((l) => l !== laneA);
      const laneB = rng.pick(remaining);
      const safeLane = remaining.find((l) => l !== laneB);
      if (rng.chance(0.72)) {
        const comboType = rng.chance(0.6) ? 'fence' : 'low_oven';
        addEntity(world, { type: comboType, lane: laneB, z: spawnZ });
        if (rng.chance(0.8)) {
          addCornLine(world, safeLane, spawnZ + 3.0, 4, 2.3, 0.55);
        } else {
          addCornArc(world, laneB, spawnZ, 5, 5.2, 1.58);
        }
      } else {
        addCornLine(world, safeLane, spawnZ + 3.0, 4, 2.3, 0.55);
      }
    } else {
      // Corn corridor + flank obstacle
      const cornLane = rng.pick(lanes);
      addCornLine(world, cornLane, spawnZ + 3.0, 5, 2.3, 0.55);
      const flankLane = rng.pick(lanes.filter((l) => l !== cornLane));
      const flankType = rng.pick(['fence', 'low_oven', 'hay_cart', 'gantry']);
      addEntity(world, { type: flankType, lane: flankLane, z: spawnZ - 1.5 });
    }
  } else {
    // LEVEL 3 "FOREST EDGE": full pool, densest combos, always at least one survivable lane
    if (roll < 0.24) {
      // Double full-block leaving 1 open lane (or jumpable fence + corn)
      const safeLane = rng.pick(lanes);
      for (const l of lanes) {
        if (l !== safeLane) {
          addEntity(world, { type: rng.chance(0.55) ? 'big_oven' : 'hay_cart', lane: l, z: spawnZ });
        }
      }
      addCornLine(world, safeLane, spawnZ + 3.2, 4, 2.3, 0.55);
    } else if (roll < 0.52) {
      // Full-track 3-lane gantry or 2-lane gantry + full-block/fence combo
      const multi = rng.next();
      if (multi < 0.3) {
        for (const l of lanes) {
          addEntity(world, { type: 'gantry', lane: l, z: spawnZ });
        }
        addCornLine(world, rng.pick(lanes), spawnZ + 2.8, 4, 2.2, 0.5);
      } else {
        const gLane = rng.pick(lanes);
        addEntity(world, { type: 'gantry', lane: gLane, z: spawnZ });
        const rem = lanes.filter((l) => l !== gLane);
        addEntity(world, { type: rng.chance(0.5) ? 'big_oven' : 'hay_cart', lane: rem[0], z: spawnZ });
        addEntity(world, { type: rng.chance(0.55) ? 'fence' : 'gantry', lane: rem[1], z: spawnZ });
        addCornLine(world, gLane, spawnZ + 2.2, 3, 2.3, 0.5);
      }
    } else if (roll < 0.8) {
      // Full-block + fence + open/gantry
      const laneA = rng.pick(lanes);
      addEntity(world, { type: rng.chance(0.5) ? 'big_oven' : 'hay_cart', lane: laneA, z: spawnZ });
      const rem = lanes.filter((l) => l !== laneA);
      const fenceLane = rng.pick(rem);
      const safeLane = rem.find((l) => l !== fenceLane);
      addEntity(world, { type: rng.chance(0.6) ? 'fence' : 'low_oven', lane: fenceLane, z: spawnZ });
      if (rng.chance(0.6)) {
        addCornArc(world, fenceLane, spawnZ, 5, 5.2, 1.58);
      } else {
        addCornLine(world, safeLane, spawnZ + 3.0, 4, 2.3, 0.55);
      }
    } else {
      // Dense staggered 2-lane obstacles + corn arc/line
      const openLane = rng.pick(lanes);
      const others = lanes.filter((l) => l !== openLane);
      addEntity(world, { type: rng.pick(['fence', 'low_oven']), lane: others[0], z: spawnZ });
      addEntity(world, { type: rng.pick(['big_oven', 'hay_cart', 'gantry']), lane: others[1], z: spawnZ - 1.8 });
      addCornLine(world, openLane, spawnZ + 3.0, 5, 2.3, 0.55);
    }
  }

  world.spawnDistAccum = rng.range(lvlCfg.waveMin, lvlCfg.waveMax);
}

function emitDust(world, laneCoord, y, count = 2, spread = 1) {
  const baseX = laneCoord * 1.7;
  for (let i = 0; i < count; i++) {
    world.particles.push({
      kind: 'dust',
      x: baseX + world.rng.range(-0.35, 0.35) * spread,
      y: y + 0.06,
      z: world.rng.range(-0.15, 0.25),
      vx: world.rng.range(-0.9, 0.9) * spread,
      vy: world.rng.range(0.5, 1.4),
      vz: world.rng.range(1.0, 3.2),
      size: world.rng.range(0.14, 0.28),
      life: 0,
      maxLife: world.rng.range(0.28, 0.48),
      color: 0xdba676,
    });
  }
}

function emitFeathers(world, laneCoord, worldY, count = 18) {
  const baseX = laneCoord * 1.7;
  const colors = [
    PALETTE.turkeyBody,
    PALETTE.tailAmber,
    PALETTE.tailRust,
    PALETTE.tailTeal,
    PALETTE.tailCream,
  ];
  for (let i = 0; i < count; i++) {
    const angle = world.rng.range(0, Math.PI * 2);
    const spd = world.rng.range(1.6, 4.4);
    world.particles.push({
      kind: 'feather',
      x: baseX + world.rng.range(-0.25, 0.25),
      y: worldY + 0.55 + world.rng.range(-0.15, 0.2),
      z: world.rng.range(-0.2, 0.2),
      vx: Math.cos(angle) * spd,
      vy: world.rng.range(2.2, 5.2),
      vz: Math.sin(angle) * spd * 0.6 + 1.5,
      rot: world.rng.range(0, Math.PI * 2),
      vrot: world.rng.range(-8, 8),
      size: world.rng.range(0.14, 0.24),
      life: 0,
      maxLife: world.rng.range(0.65, 1.15),
      color: world.rng.pick(colors),
    });
  }
}

function emitSparkles(world, laneCoord, worldY, count = 10) {
  const baseX = laneCoord * 1.7;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + world.rng.range(-0.2, 0.2);
    const spd = world.rng.range(1.2, 3.0);
    world.particles.push({
      kind: 'sparkle',
      x: baseX,
      y: worldY,
      z: 0,
      vx: Math.cos(angle) * spd,
      vy: world.rng.range(1.2, 3.2),
      vz: Math.sin(angle) * spd * 0.5,
      size: world.rng.range(0.1, 0.18),
      life: 0,
      maxLife: world.rng.range(0.35, 0.6),
      color: i % 2 === 0 ? PALETTE.cornGold : PALETTE.cornHighlight,
    });
  }
}

function applyHit(world, reason) {
  const t = world.turkey;
  if (t.invulnTimer > 0 || world.phase !== 'playing') return;

  world.lives = Math.max(0, world.lives - 1);
  t.invulnTimer = INVULN_DURATION;
  t.hitFlash = 0.32;
  t.landTimer = 0.18;
  world.gobbleStreak = 0;

  world.farmerGap = Math.max(0, world.farmerGap - GAP_HIT_SURGE);
  world.farmer.surgeTimer = 0.85;
  world.shakeTimer = 0.36;
  world.shakeAmp = 0.35;

  emitFeathers(world, t.visualLane, t.y, 18);

  if (world.lives <= 0 || world.farmerGap <= 0) {
    world.farmerGap = 0;
    t.invulnTimer = 0;
    t.hitFlash = 0;
    world.phase = 'lost';
    world.events.push({ type: 'lose', reason });
  } else {
    world.events.push({ type: 'hit', reason });
  }
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life += dt;
    if (pt.life >= pt.maxLife) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    if (pt.kind === 'feather') {
      pt.vy -= 7.5 * dt;
      pt.vx *= 0.96;
      pt.rot += pt.vrot * dt;
    } else if (pt.kind === 'sparkle') {
      pt.vy -= 4.0 * dt;
    } else {
      pt.size += 0.35 * dt;
    }
  }
}

export function stepWorld(world, actions = {}, dt = STEP) {
  world.ticks += 1;
  world.elapsed += dt;

  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - dt);
  }

  // Title idle loop
  if (world.phase === 'title') {
    world.turkey.runPhase += dt * 7.5;
    world.turkey.wingPhase += dt * 6.0;
    world.farmer.runPhase += dt * 6.5;
    if (actions.start) {
      startRun(world);
    }
    return;
  }

  // End screens
  if (world.phase === 'won' || world.phase === 'lost') {
    updateParticles(world, dt);
    world.turkey.runPhase += dt * 4.5;
    world.turkey.wingPhase += dt * 5.0;
    world.farmer.runPhase += dt * 4.5;
    if (actions.restart) {
      startRun(world, world.seed);
    }
    return;
  }

  const t = world.turkey;
  world.runTime += dt;

  // Input actions
  if (actions.left && t.lane > -1) {
    t.lane -= 1;
    world.events.push({ type: 'lane' });
  }
  if (actions.right && t.lane < 1) {
    t.lane += 1;
    world.events.push({ type: 'lane' });
  }
  if (actions.jump && t.grounded) {
    t.vy = JUMP_VELOCITY;
    t.y = 0.02;
    t.grounded = false;
    t.duckTimer = 0;
    t.landTimer = 0;
    emitDust(world, t.visualLane, 0, 5, 1.3);
    world.events.push({ type: 'jump' });
  }
  if (actions.duck) {
    if (!t.grounded) {
      // Fast-fall slam into slide
      t.vy = Math.min(t.vy, -18.0);
    }
    if (t.duckTimer <= 0) {
      world.events.push({ type: 'duck' });
    }
    t.duckTimer = DUCK_DURATION;
  }

  // Smooth lane movement & spring-driven body roll
  const laneDiff = t.lane - t.visualLane;
  const maxStep = LANE_SWITCH_SPEED * dt;
  const prevVisual = t.visualLane;
  if (Math.abs(laneDiff) <= maxStep) {
    t.visualLane = t.lane;
  } else {
    t.visualLane += Math.sign(laneDiff) * maxStep;
  }
  t.laneVel = (t.visualLane - prevVisual) / dt;

  // Roll tilts into the move (moving right -> negative rotZ in Three.js right-handed coords)
  const targetTilt = Math.max(-TILT_CLAMP, Math.min(TILT_CLAMP, -t.laneVel * TILT_GAIN));
  t.tiltVel += (targetTilt - t.tilt) * TILT_SPRING * dt;
  t.tiltVel *= Math.exp(-TILT_DAMPING * dt);
  t.tilt = Math.max(-TILT_CLAMP, Math.min(TILT_CLAMP, t.tilt + t.tiltVel * dt));

  // Asymmetric jump/fall gravity
  if (!t.grounded || t.vy > 0) {
    t.y += t.vy * dt;
    const gravScale = t.vy > 0 ? GRAVITY_RISE_SCALE : GRAVITY_FALL_SCALE;
    t.vy -= GRAVITY * gravScale * dt;
    t.wingPhase += dt * (t.vy > 2 ? 22 : 10);
    if (t.y <= 0) {
      t.y = 0;
      t.vy = 0;
      t.grounded = true;
      t.landTimer = 0.18;
      emitDust(world, t.visualLane, 0, 6, 1.4);
    }
  } else {
    t.wingPhase += dt * 16;
  }

  if (t.landTimer > 0) t.landTimer = Math.max(0, t.landTimer - dt);
  if (t.duckTimer > 0) t.duckTimer = Math.max(0, t.duckTimer - dt);
  if (t.invulnTimer > 0) t.invulnTimer = Math.max(0, t.invulnTimer - dt);
  if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);

  // Piecewise-linear speed progression through (0,13), (350,18.5), (700,23.5), (1000,28)
  const progress = Math.min(1, world.distance / GOAL_DISTANCE);
  const duckBoost = t.duckTimer > 0 && t.grounded ? 1.08 : 1.0;
  world.speed = getSpeedForDistance(world.distance) * duckBoost;

  const deltaDist = world.speed * dt;
  world.distance = Math.min(GOAL_DISTANCE, world.distance + deltaDist);

  // Level boundary transitions (emit once each at 350 m and 700 m)
  if (world.level < 2 && world.distance >= LEVELS[1].startDist) {
    world.level = 2;
    world.levelName = LEVELS[1].name;
    world.knifeTimer = world.rng.range(1.5, 2.6);
    world.events.push({ type: 'level', level: 2 });
  }
  if (world.level < 3 && world.distance >= LEVELS[2].startDist) {
    world.level = 3;
    world.levelName = LEVELS[2].name;
    world.knifeTimer = Math.min(world.knifeTimer, world.rng.range(1.0, 2.0));
    world.events.push({ type: 'level', level: 3 });
  }

  world.distScoreAccum += deltaDist * SCORE_DIST_RATE;
  if (world.distScoreAccum >= 1) {
    const pts = Math.floor(world.distScoreAccum);
    world.score += pts;
    world.distScoreAccum -= pts;
  }

  // Run cycles & ground dust
  t.runPhase += dt * (world.speed * 0.92);
  world.farmer.runPhase += dt * (world.speed * 0.78);
  world.farmer.swooshPhase += dt * 5.2;

  if (t.grounded) {
    t.dustAccum += dt * (t.duckTimer > 0 ? 22 : 10);
    while (t.dustAccum >= 1) {
      t.dustAccum -= 1;
      emitDust(world, t.visualLane, 0, 1, t.duckTimer > 0 ? 1.4 : 0.75);
    }
    if (t.duckTimer <= 0 && world.distance - t.lastStepDistance >= 2.1) {
      t.lastStepDistance = world.distance;
      const speedNorm = Math.max(0, Math.min(1, (world.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));
      world.events.push({ type: 'step', speedNorm });
    }
  }

  // Farmer Hank gap mechanics
  const creepRate = GAP_CREEP_BASE + GAP_CREEP_SCALE * progress;
  world.farmerGap -= creepRate * dt;
  if (t.duckTimer > 0 && t.grounded) {
    world.farmerGap = Math.min(GAP_MAX, world.farmerGap + 0.32 * dt);
  }
  if (world.farmer.surgeTimer > 0) {
    world.farmer.surgeTimer = Math.max(0, world.farmer.surgeTimer - dt);
  }

  // During first 2.5s of run, Hank falls back smoothly from right behind turkey
  const gapLerpRate = world.elapsed < 2.6 && world.farmer.surgeTimer <= 0 ? 1.7 : 7.5;
  world.farmer.visualGap += (world.farmerGap - world.farmer.visualGap) * Math.min(1, dt * gapLerpRate);
  world.farmer.visualLane += (t.visualLane * 0.8 - world.farmer.visualLane) * Math.min(1, dt * 4.5);

  if (world.farmerGap <= 0) {
    world.farmerGap = 0;
    world.phase = 'lost';
    world.events.push({ type: 'lose', reason: 'caught' });
    return;
  }

  // Goal reached!
  if (world.distance >= GOAL_DISTANCE) {
    world.phase = 'won';
    world.events.push({ type: 'win' });
    return;
  }

  // Spawning track waves (pause right before 1000 m forest clearing)
  if (world.distance < GOAL_DISTANCE - 155) {
    world.spawnDistAccum -= deltaDist;
    if (world.spawnDistAccum <= 0) {
      spawnWave(world);
    }
  }

  // Knife drop spawning in Level 2 (MARKET TOWN) and Level 3 (FOREST EDGE)
  if (world.level >= 2 && world.distance < GOAL_DISTANCE - 45) {
    world.knifeTimer -= dt;
    if (world.knifeTimer <= 0) {
      const impactDelay = KNIFE_WARN_DURATION + KNIFE_FALL_DURATION;
      const knifeSpawnZ = -(world.speed * impactDelay);
      const adjLanes = [-1, 0, 1].filter((l) => Math.abs(l - t.lane) === 1);
      let targetLane = world.rng.chance(0.6) ? t.lane : world.rng.pick(adjLanes);

      const isBlockedNear = (lane) =>
        world.entities.some(
          (ent) =>
            ent.lane === lane &&
            ent.type !== 'corn' &&
            ent.type !== 'knife' &&
            Math.abs(ent.z - knifeSpawnZ) < 4.5,
        );

      // Keep at least one adjacent escape or jump clear so knife drops remain fair
      if (isBlockedNear(targetLane)) {
        const alt = [-1, 0, 1].filter((l) => l !== targetLane && !isBlockedNear(l));
        if (alt.length > 0) {
          targetLane = world.rng.pick(alt);
        }
      }

      const otherSafe = [-1, 0, 1].some((l) => l !== targetLane && !isBlockedNear(l));
      if (!otherSafe) {
        world.knifeTimer = 0.65;
      } else {
        addEntity(world, {
          type: 'knife',
          lane: targetLane,
          z: knifeSpawnZ,
          knifeState: 'warning',
          stateTimer: 0,
          knifeY: 9.0,
          warnDuration: KNIFE_WARN_DURATION,
          fallDuration: KNIFE_FALL_DURATION,
          stuckDuration: KNIFE_STUCK_DURATION,
        });
        world.events.push({ type: 'knife_warn' });
        world.knifeTimer = world.level === 3 ? world.rng.range(2.8, 4.8) : world.rng.range(5.0, 8.0);
      }
    }
  }

  // Advance entities (+z toward camera) & check collisions near z = 0
  const isDucking = t.duckTimer > 0 && t.y < 0.22;
  const turkeyTopY = t.y + (isDucking ? 0.62 : 1.05);

  for (let i = world.entities.length - 1; i >= 0; i--) {
    const e = world.entities[i];
    e.z += deltaDist;
    e.bobPhase += dt * 4.5;

    if (e.type === 'knife') {
      e.stateTimer += dt;
      if (e.knifeState === 'warning') {
        e.knifeY = 9.0;
        if (e.stateTimer >= e.warnDuration) {
          e.knifeState = 'falling';
          e.stateTimer -= e.warnDuration;
          world.events.push({ type: 'knife_drop' });
        }
      }
      if (e.knifeState === 'falling') {
        const frac = Math.min(1, e.stateTimer / e.fallDuration);
        e.knifeY = 9.0 * (1 - frac);
        if (e.stateTimer >= e.fallDuration) {
          e.knifeState = 'stuck';
          e.stateTimer -= e.fallDuration;
          e.knifeY = 0;
          world.events.push({ type: 'knife_thunk' });

          if (Math.abs(e.z) < KNIFE_HIT_Z_RANGE) {
            const laneAligned = Math.abs(t.visualLane - e.lane) < 0.44;
            if (laneAligned && t.y <= KNIFE_CLEAR_Y) {
              e.hit = true;
              applyHit(world, 'knife');
            } else if (Math.abs(t.visualLane - e.lane) <= 1.15) {
              world.score += SCORE_NEARMISS;
              emitFeathers(world, t.visualLane, t.y, 8);
              world.events.push({ type: 'nearmiss', bonus: SCORE_NEARMISS });
            }
          }
        }
      } else if (e.knifeState === 'stuck') {
        e.knifeY = 0;
        if (e.stateTimer >= e.stuckDuration) {
          world.entities.splice(i, 1);
          continue;
        }
      }

      if (e.z > Z_DESPAWN) {
        world.entities.splice(i, 1);
      }
      continue;
    }

    const laneAligned = Math.abs(t.visualLane - e.lane) < 0.44;
    const zRange = e.type === 'corn' ? 0.92 : HIT_Z_RANGE;

    if (!e.hit && Math.abs(e.z) <= zRange && laneAligned) {
      if (e.type === 'corn') {
        if (t.y <= e.worldY + 0.58 && turkeyTopY >= e.worldY - 0.55) {
          e.hit = true;
          world.cornCount += 1;
          world.score += SCORE_CORN;
          world.farmerGap = Math.min(GAP_MAX, world.farmerGap + GAP_CORN_PUSH);
          world.gobbleStreak += 1;
          emitSparkles(world, e.lane, e.worldY, 10);
          world.events.push({ type: 'corn' });
          if (world.gobbleStreak % 4 === 0) {
            world.events.push({ type: 'gobble' });
          }
          world.entities.splice(i, 1);
          continue;
        }
      } else if (e.type === 'fence' || e.type === 'low_oven') {
        if (t.y < FENCE_CLEAR_Y) {
          e.hit = true;
          applyHit(world, e.type);
        }
      } else if (e.type === 'gantry') {
        // Must slide under cleaver bar (standing or jumping hits)
        if (!isDucking || turkeyTopY > GANTRY_CLEAR_Y) {
          e.hit = true;
          applyHit(world, 'gantry');
        }
      } else if (e.type === 'big_oven' || e.type === 'hay_cart') {
        e.hit = true;
        applyHit(world, e.type);
      }
    }

    // Near-miss / clean dodge bonus once obstacle passes behind turkey
    if (e.type !== 'corn' && !e.passed && !e.hit && e.z > HIT_Z_RANGE + 0.15) {
      e.passed = true;
      world.dodges += 1;
      world.score += SCORE_DODGE;
      world.farmerGap = Math.min(GAP_MAX, world.farmerGap + GAP_DODGE_PUSH);
    }

    if (e.z > Z_DESPAWN) {
      world.entities.splice(i, 1);
    }
  }

  updateParticles(world, dt);
}

export function laneToWorldX(laneCoord) {
  return laneCoord * (LANE_POSITIONS[2] - LANE_POSITIONS[1]);
}
