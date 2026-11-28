// Boot, Three.js scene wiring, fixed-timestep loop, DOM HUD sync, and shot staging.
import { createAudio } from './audio.js';
import { GAP_MAX, GOAL_DISTANCE, MAX_LIVES, STEP } from './config.js';
import { createInput } from './input.js';
import { createGameScene } from './scene.js';
import { stageShot } from './shots.js';
import { createWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const audio = createAudio();
const input = createInput(canvas, () => audio.unlock());
const gameScene = createGameScene(canvas);

window.addEventListener('resize', () => gameScene.resize());

const params = new URLSearchParams(window.location.search);
const rawSeed = Number.parseInt(params.get('seed') ?? '1', 10);
const seed = Number.isFinite(rawSeed) ? rawSeed : 1;
const shotName = params.get('shot');

const world = createWorld(seed);

const dom = {
  hud: document.getElementById('hud'),
  titleVignette: document.getElementById('title-vignette'),
  dangerVignette: document.getElementById('danger-vignette'),
  hearts: document.getElementById('hud-hearts'),
  score: document.getElementById('hud-score'),
  corn: document.getElementById('hud-corn'),
  levelChip: document.getElementById('hud-level-chip'),
  distFill: document.getElementById('hud-dist-fill'),
  distText: document.getElementById('hud-dist-text'),
  gapPanel: document.getElementById('hud-gap-panel'),
  gapFill: document.getElementById('hud-gap-fill'),
  gapText: document.getElementById('hud-gap-text'),
  mute: document.getElementById('hud-mute'),
  levelBanner: document.getElementById('level-banner'),
  levelBannerBig: document.getElementById('level-banner-big'),
  levelBannerSub: document.getElementById('level-banner-sub'),
  title: document.getElementById('overlay-title'),
  won: document.getElementById('overlay-won'),
  lost: document.getElementById('overlay-lost'),
  wonScore: document.getElementById('won-score'),
  wonDist: document.getElementById('won-dist'),
  wonCorn: document.getElementById('won-corn'),
  wonTime: document.getElementById('won-time'),
  lostScore: document.getElementById('lost-score'),
  lostDist: document.getElementById('lost-dist'),
  lostCorn: document.getElementById('lost-corn'),
  lostLevel: document.getElementById('lost-level'),
};

let bannerTimeout = null;
let prevHudPhase = world.phase;
let prevHudLevel = world.level;
let lastScore = 0;
let lastScoreMilestone = 0;
let prevDanger = false;

function refreshMuteButton() {
  if (!dom.mute) return;
  if (shotName) {
    dom.mute.style.display = 'none';
    return;
  }
  dom.mute.style.display = '';
  dom.mute.textContent = audio.isMuted() ? 'SOUND: MUTED (M)' : 'SOUND: ON (M)';
}

if (dom.mute) {
  dom.mute.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasMuted = audio.isMuted();
    audio.unlock();
    if (audio.isMuted() === wasMuted) {
      audio.toggleMute();
    }
    refreshMuteButton();
    dom.mute.blur();
  });
}

function triggerClassAnim(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function showLevelBanner(levelNum, levelName) {
  if (!dom.levelBanner) return;
  dom.levelBannerBig.textContent = `LEVEL ${levelNum}`;
  dom.levelBannerSub.textContent = levelName;
  triggerClassAnim(dom.levelBanner, 'show');
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    dom.levelBanner.classList.remove('show');
  }, 2200);
}

function handleHudEvents(events) {
  let scorePopupEvent = false;
  for (const ev of events) {
    if (ev.type === 'level') {
      showLevelBanner(ev.level, world.levelName);
      triggerClassAnim(dom.levelChip, 'flash');
    } else if (ev.type === 'corn' || ev.type === 'nearmiss') {
      scorePopupEvent = true;
    }
  }
  const milestone = Math.floor(world.score / 500);
  if (world.score > lastScore && (scorePopupEvent || milestone > lastScoreMilestone)) {
    triggerClassAnim(dom.score, 'pop');
  }
  lastScore = world.score;
  lastScoreMilestone = milestone;
}

function updateHud() {
  const isPlaying = world.phase === 'playing';
  dom.hud.style.display = isPlaying ? 'flex' : 'none';
  dom.title.style.display = world.phase === 'title' ? 'flex' : 'none';
  dom.titleVignette.style.display = world.phase === 'title' ? 'block' : 'none';
  dom.won.style.display = world.phase === 'won' ? 'flex' : 'none';
  dom.lost.style.display = world.phase === 'lost' ? 'flex' : 'none';

  if (isPlaying) {
    if (prevHudPhase !== 'playing' && !shotName) {
      showLevelBanner(world.level, world.levelName);
      triggerClassAnim(dom.levelChip, 'flash');
      lastScore = world.score;
      lastScoreMilestone = Math.floor(world.score / 500);
    }

    const full = '&#9829;'.repeat(world.lives);
    const empty = '&#9825;'.repeat(Math.max(0, MAX_LIVES - world.lives));
    dom.hearts.innerHTML = full + empty;
    dom.score.textContent = String(world.score);
    dom.corn.textContent = String(world.cornCount);

    dom.levelChip.textContent = `LV ${world.level} · ${world.levelName}`;
    if (world.level !== prevHudLevel) {
      triggerClassAnim(dom.levelChip, 'flash');
      prevHudLevel = world.level;
    }

    const distPct = Math.min(100, (world.distance / GOAL_DISTANCE) * 100);
    dom.distFill.style.width = `${distPct.toFixed(1)}%`;
    dom.distText.textContent = `${Math.floor(world.distance)} / ${GOAL_DISTANCE} m`;

    const gapPct = Math.max(0, Math.min(100, (world.farmerGap / GAP_MAX) * 100));
    dom.gapFill.style.width = `${gapPct.toFixed(1)}%`;
    dom.gapText.textContent = `${world.farmerGap.toFixed(1)} m`;

    const inDanger = world.farmerGap < 6.5;
    dom.gapPanel.classList.toggle('danger', inDanger);
    const dangerOpacity = inDanger ? Math.max(0, Math.min(1, (6.5 - world.farmerGap) / 6.5)) : 0;
    dom.dangerVignette.style.opacity = dangerOpacity.toFixed(3);
  } else {
    dom.dangerVignette.style.opacity = '0';
    dom.gapPanel.classList.remove('danger');
    if (world.phase === 'won') {
      dom.wonScore.textContent = String(world.score);
      dom.wonDist.textContent = `${Math.floor(world.distance)} m`;
      dom.wonCorn.textContent = String(world.cornCount);
      dom.wonTime.textContent = `${world.runTime.toFixed(1)} s`;
    } else if (world.phase === 'lost') {
      dom.lostScore.textContent = String(world.score);
      dom.lostDist.textContent = `${Math.floor(world.distance)} m`;
      dom.lostCorn.textContent = String(world.cornCount);
      dom.lostLevel.textContent = `LEVEL ${world.level} · ${world.levelName}`;
    }
  }

  refreshMuteButton();
  prevHudPhase = world.phase;
}

let frozenShot = false;
if (shotName) {
  stageShot(shotName, world);
  world.events.length = 0;
  frozenShot = true;
}

updateHud();
gameScene.updateTheme(world.distance);
gameScene.render(world, STEP);
if (shotName) {
  gameScene.ready.then(() => {
    gameScene.render(world, STEP);
    window.__shotReady = true;
  });
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  const rawDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  const actions = input.consume();
  if (actions.toggleMute) {
    audio.toggleMute();
  }

  if (
    frozenShot &&
    (actions.start || actions.restart || actions.left || actions.right || actions.jump || actions.duck)
  ) {
    frozenShot = false;
  }

  if (!frozenShot) {
    accumulator += rawDt;
    let firstTick = true;
    while (accumulator >= STEP) {
      stepWorld(world, firstTick ? actions : {}, STEP);
      firstTick = false;
      accumulator -= STEP;
    }

    if (world.events.length > 0) {
      handleHudEvents(world.events);
      audio.handleEvents(world.events);
      world.events.length = 0;
    }
  }

  const inDanger = !frozenShot && world.phase === 'playing' && world.farmerGap < 6.5;
  if (inDanger && !prevDanger) {
    audio.dangerSting();
  }
  prevDanger = inDanger;
  audio.update(rawDt, { danger: inDanger, gap: world.farmerGap });

  updateHud();
  gameScene.updateTheme(world.distance);
  gameScene.render(world, frozenShot ? 0 : rawDt);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
