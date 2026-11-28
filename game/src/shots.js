// Deterministic screenshot scene staging using real simulation steps and 3D autopilot.
import { GOAL_DISTANCE, STEP } from './config.js';
import { startRun, stepWorld } from './world.js';

function isFullBlocker(type) {
  return type === 'big_oven' || type === 'hay_cart';
}

function isJumpable(type) {
  return type === 'fence' || type === 'low_oven';
}

function evaluateLaneSafety(world, lane, allowCorn = true, gantryMinZ = -42, avoidCorn = false) {
  let score = 0;
  let needJump = false;
  let needDuck = false;

  for (const e of world.entities) {
    // Ahead entities have z in [-42, 1.2] (approaching z = 0 from -z)
    if (e.lane !== lane || e.z > 0.9 || e.z < -42) continue;
    const dist = Math.max(0.4, -e.z);

    if (e.type === 'corn') {
      if (avoidCorn && e.z < -0.2 && dist < 14) {
        score -= 14 / (dist + 1.5);
      } else if (allowCorn && e.z < -0.2) {
        score += 3.5 / (dist + 1.5);
      }
      continue;
    }

    if (e.type === 'knife') {
      if (e.knifeState !== 'stuck' && dist < 18) {
        score -= 180 / (dist + 1.2);
      }
      continue;
    }

    if (isFullBlocker(e.type)) {
      if (dist < 14) score -= 240 / (dist + 0.8);
      else score -= 40 / dist;
    } else if (e.type === 'gantry') {
      if (e.z < gantryMinZ) continue;
      if (dist < 6.5 && (world.turkey.duckTimer <= 0 || world.turkey.y > 0.15)) {
        needDuck = true;
      }
      if (dist < 16) score -= 95 / (dist + 1.0);
    } else if (isJumpable(e.type)) {
      if (dist < 6.0 && world.turkey.y < 0.95) {
        needJump = true;
      }
      if (dist < 12) score -= 20 / (dist + 1.0);
    }
  }

  return { score, needJump, needDuck };
}

function decideAutopilot(world, opts = {}) {
  const { allowCorn = true, avoidCorn = false, ignoreGantryDuck = false, gantryMinZ = -42 } = opts;
  const t = world.turkey;
  const actions = { left: false, right: false, jump: false, duck: false };

  const curEval = evaluateLaneSafety(world, t.lane, allowCorn, gantryMinZ, avoidCorn);
  let bestLane = t.lane;
  let bestScore = curEval.score + 0.4;

  for (const l of [-1, 0, 1]) {
    if (l === t.lane) continue;

    if (Math.abs(l - t.lane) === 2) {
      const midBlocked = world.entities.some(
        (e) => e.lane === 0 && e.type !== 'corn' && e.z > -5.5 && e.z < 0.8,
      );
      if (midBlocked) continue;
    }

    const immediateBlock = world.entities.some(
      (e) =>
        e.lane === l &&
        (isFullBlocker(e.type) ||
          (e.type === 'knife' && e.knifeState !== 'stuck') ||
          (e.type === 'gantry' && t.duckTimer <= 0) ||
          (isJumpable(e.type) && t.y < 0.95)) &&
        e.z > -4.5 &&
        e.z < 0.9,
    );
    if (immediateBlock) continue;

    const ev = evaluateLaneSafety(world, l, allowCorn, gantryMinZ, avoidCorn);
    const distPen = Math.abs(l - t.lane) * 0.6;
    if (ev.score - distPen > bestScore) {
      bestScore = ev.score - distPen;
      bestLane = l;
    }
  }

  if (bestLane < t.lane) {
    actions.left = true;
  } else if (bestLane > t.lane) {
    actions.right = true;
  } else if (curEval.needJump && t.grounded) {
    actions.jump = true;
  } else if (!ignoreGantryDuck && curEval.needDuck && t.duckTimer <= 0) {
    actions.duck = true;
  }

  return actions;
}

export function stageShot(name, world) {
  if (name === 'start') {
    for (let i = 0; i < 50; i++) {
      stepWorld(world, {}, STEP);
    }
    return world;
  }

  if (name === 'play') {
    startRun(world, world.seed);
    for (let i = 0; i < 2400; i++) {
      const act = decideAutopilot(world);
      stepWorld(world, act, STEP);
      if (world.phase !== 'playing') break;

      const aheadObs = world.entities.filter((e) => e.z < -4 && e.z > -36 && e.type !== 'corn');
      const aheadCorn = world.entities.filter((e) => e.z < -3 && e.z > -32 && e.type === 'corn');
      const nearBlocking = world.entities.some((e) => e.z > -3.5 && e.z < 1 && isFullBlocker(e.type));
      if (
        world.distance >= 220 &&
        aheadObs.length >= 2 &&
        aheadCorn.length >= 2 &&
        !nearBlocking &&
        world.turkey.grounded
      ) {
        break;
      }
    }
    return world;
  }

  if (name === 'danger') {
    startRun(world, world.seed);
    let invulnWait = 0;

    for (let i = 0; i < 20000; i++) {
      // Phase 1: autopilot cleanly until Level 2 (> 430 m), keeping gap near ~11-13.5 m
      if (world.distance <= 430) {
        const act = decideAutopilot(world, {
          allowCorn: world.farmerGap < 10.5,
          avoidCorn: world.farmerGap > 12.0,
        });
        stepWorld(world, act, STEP);
        if (world.phase !== 'playing') break;
        continue;
      }

      // Phase 2: engineer 2 stumbles in Level 2 so lives === 1 and farmerGap < 6.5
      if (world.lives > 1 && world.turkey.invulnTimer <= 0 && invulnWait <= 0) {
        const hitTarget = world.entities.find(
          (e) => e.type !== 'corn' && e.type !== 'knife' && e.z < -0.5 && e.z > -22,
        );
        const act = hitTarget
          ? {
              left: hitTarget.lane < world.turkey.lane,
              right: hitTarget.lane > world.turkey.lane,
              jump: false,
              duck: false,
            }
          : {};
        const prevLives = world.lives;
        stepWorld(world, act, STEP);
        if (world.lives < prevLives) {
          invulnWait = 20;
        }
        if (world.phase !== 'playing') break;
        continue;
      }

      if (invulnWait > 0) invulnWait -= 1;

      // Phase 3: hold lives === 1, keep gap < 6.5, and capture knife warning (z -9.5..-2) or gantry + mid lane-change
      const allowCorn = world.farmerGap < 3.6;
      const avoidCorn = world.farmerGap > 5.0;
      let act = decideAutopilot(world, { allowCorn, avoidCorn, ignoreGantryDuck: false, gantryMinZ: -12 });

      // Preserve an active lane switch so |lane - visualLane| > 0.2 and |tilt| > 0.1 can develop cleanly
      if (Math.abs(world.turkey.lane - world.turkey.visualLane) > 0.22) {
        const curBlocked = world.entities.some(
          (e) => e.lane === world.turkey.lane && isFullBlocker(e.type) && e.z > -3.5 && e.z < 1.0,
        );
        if (!curBlocked) {
          act.left = false;
          act.right = false;
        }
      } else if (world.lives === 1 && world.farmerGap < 6.5 && world.farmer.visualGap < 6.5) {
        const activeKnifeWarn = world.entities.find(
          (e) =>
            e.type === 'knife' &&
            e.knifeState === 'warning' &&
            e.z >= -10.5 &&
            e.z <= -3.0 &&
            Math.abs(e.lane - world.turkey.lane) <= 1,
        );
        const setupGantry = world.entities.find(
          (e) => e.type === 'gantry' && e.z < -6.5 && e.z > -19,
        );

        if (activeKnifeWarn && !act.jump) {
          const candidates = [-1, 0, 1].filter((l) => l !== world.turkey.lane);
          const safeStep = candidates.find((l) => {
            if (Math.abs(l - world.turkey.lane) !== 1) return false;
            return !world.entities.some(
              (e) => e.lane === l && isFullBlocker(e.type) && e.z > -8 && e.z < 1.2,
            );
          });
          if (safeStep !== undefined) {
            act = { left: safeStep < world.turkey.lane, right: safeStep > world.turkey.lane, jump: false, duck: false };
          }
        } else if (setupGantry && world.turkey.lane !== setupGantry.lane && !act.jump) {
          const stepDir = Math.sign(setupGantry.lane - world.turkey.lane);
          const nextLane = world.turkey.lane + stepDir;
          const nextBlocked = world.entities.some(
            (e) => e.lane === nextLane && isFullBlocker(e.type) && e.z > -10 && e.z < 1.2,
          );
          if (!nextBlocked) {
            act = { left: stepDir < 0, right: stepDir > 0, jump: false, duck: false };
          }
        }
      }

      stepWorld(world, act, STEP);
      if (world.phase !== 'playing') break;

      if (world.lives === 1 && world.farmerGap < 6.5 && world.farmer.visualGap < 6.5) {
        const knifeWarn = world.entities.find(
          (e) =>
            e.type === 'knife' &&
            e.knifeState === 'warning' &&
            e.z >= -9.5 &&
            e.z <= -2.0 &&
            Math.abs(e.lane - world.turkey.lane) <= 1,
        );
        const gantryAhead = world.entities.find(
          (e) => e.type === 'gantry' && e.lane === world.turkey.lane && e.z < -3.5 && e.z > -18,
        );
        const nearBlocker = world.entities.some(
          (e) => e.lane === world.turkey.lane && isFullBlocker(e.type) && e.z > -4.0 && e.z < 1.0,
        );
        const midLaneChange =
          Math.abs(world.turkey.lane - world.turkey.visualLane) > 0.2 && Math.abs(world.turkey.tilt) > 0.1;
        const turkeyVisualX = world.turkey.visualLane * 1.7;
        const farmerScreenX = turkeyVisualX * 0.8 + 0.55 + (world.farmer.visualGap < 5 ? 0.25 : 0);
        const horizontallyClear = Math.abs(turkeyVisualX - farmerScreenX) > 0.55;

        if ((knifeWarn || gantryAhead) && !nearBlocker && midLaneChange && horizontallyClear) {
          break;
        }
      }

      // Closest-state fallback before leaving Level 2 (distance 700)
      if (world.distance > 650 && world.lives === 1 && world.farmerGap < 8.0) {
        const knifeWarn = world.entities.find((e) => e.type === 'knife' && e.knifeState === 'warning');
        if (knifeWarn || world.farmerGap < 6.8) {
          break;
        }
      }
      if (world.distance > 690 && world.lives === 1 && world.farmerGap < 8.0) {
        break;
      }
    }
    return world;
  }

  if (name === 'end') {
    startRun(world, world.seed);
    for (let i = 0; i < 6500; i++) {
      const act = decideAutopilot(world, { allowCorn: true });
      stepWorld(world, act, STEP);
      if (world.phase === 'won' || world.phase === 'lost') {
        for (let j = 0; j < 20; j++) stepWorld(world, {}, STEP);
        break;
      }
    }
    return world;
  }

  if (name === 'caught') {
    startRun(world, world.seed);
    for (let i = 0; i < 4000; i++) {
      const target = world.entities.find((e) => e.type !== 'corn' && e.z < -0.5 && e.z > -24);
      const act = target
        ? {
            left: target.lane < world.turkey.lane,
            right: target.lane > world.turkey.lane,
            jump: false,
            duck: false,
          }
        : {};
      stepWorld(world, act, STEP);
      if (world.phase === 'lost') {
        for (let j = 0; j < 20; j++) stepWorld(world, {}, STEP);
        break;
      }
    }
    return world;
  }

  return world;
}

export { GOAL_DISTANCE };
