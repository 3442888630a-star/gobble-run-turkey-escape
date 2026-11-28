// WebAudio-synthesised sound effects & procedural farm music (zero external audio files).
// Starts muted until the first user gesture, with manual mute toggle on M or button click.

const CORN_LADDER = [0, 2, 4, 5, 7, 9, 11, 12];
const MUSIC_BPM = 116;
const STEP_DUR = 60 / MUSIC_BPM / 2; // 8th-note duration
const LOOKAHEAD_MS = 40;
const SCHEDULE_AHEAD_S = 0.12;

// 4-bar loop (32 8th-note steps) over G - C - G - D in G major pentatonic
const BANJO_PATTERN = [
  392.0, 0, 493.88, 587.33, 0, 659.25, 587.33, 493.88,
  659.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 587.33,
  493.88, 587.33, 0, 493.88, 440.0, 0, 392.0, 493.88,
  440.0, 0, 587.33, 440.0, 0, 493.88, 440.0, 392.0,
];
const BASS_ROOTS = [98.0, 130.81, 98.0, 146.83]; // G2, C3, G2, D3
const HARMONICA_CUES = new Map([
  [0, 493.88],
  [8, 659.25],
  [24, 587.33],
]);

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let muted = true;
  let unlocked = false;

  let stepPanSign = -1;
  let combo = 0;
  let lastPickupTime = -Infinity;
  let heartbeatTimer = 0;

  let musicTimerId = null;
  let nextStepTime = 0;
  let musicStep = 0;
  let musicLoop = 0;

  function syncMasterGain(immediate = false) {
    if (!masterGain || !ctx) return;
    const target = muted ? 0 : 1;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    if (immediate) {
      masterGain.gain.setValueAtTime(target, now);
    } else {
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(target, now + 0.02);
    }
  }

  function ensureContext() {
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);
        masterGain.connect(ctx.destination);

        sfxGain = ctx.createGain();
        sfxGain.gain.setValueAtTime(1, ctx.currentTime);
        sfxGain.connect(masterGain);

        musicGain = ctx.createGain();
        musicGain.gain.setValueAtTime(0.9, ctx.currentTime);
        musicGain.connect(masterGain);
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().then(() => tickMusic()).catch(() => {});
    }
  }

  function canPlay() {
    return !muted && unlocked && ctx && ctx.state === 'running';
  }

  function unlock() {
    if (!unlocked) {
      unlocked = true;
      muted = false;
    }
    ensureContext();
    syncMasterGain();
    startMusic();
  }

  function toggleMute() {
    ensureContext();
    unlocked = true;
    muted = !muted;
    syncMasterGain();
    if (!muted) {
      startMusic();
    }
    return muted;
  }

  function playTone(type, startFreq, endFreq, duration, volume = 0.14, delay = 0, targetNode = sfxGain) {
    if (!canPlay() || !sfxGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(targetNode || sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(
    duration,
    filterFreq,
    volume = 0.16,
    delay = 0,
    filterType = 'lowpass',
    endFilterFreq = null,
    targetNode = sfxGain,
  ) {
    if (!canPlay() || !sfxGain) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    if (endFilterFreq !== null && endFilterFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFilterFreq), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(targetNode || sfxGain);
    src.start(now);
  }

  function playGobble() {
    if (!canPlay() || !sfxGain) return;
    const now = ctx.currentTime;
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(420, now);
    carrier.frequency.linearRampToValueAtTime(510, now + 0.12);
    carrier.frequency.linearRampToValueAtTime(310, now + 0.42);

    // Rapid vibrato for classic gobble wobble
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
    gain.gain.setValueAtTime(0.16, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    carrier.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + 0.46);
    lfo.stop(now + 0.46);
  }

  function playStep(speedNorm = 0) {
    if (!canPlay() || !sfxGain) return;
    const clampedSpeed = Math.max(0, Math.min(1, Number.isFinite(speedNorm) ? speedNorm : 0));
    const vol = 0.05 + 0.05 * clampedSpeed;
    let dest = sfxGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(stepPanSign * 0.12, ctx.currentTime);
      panner.connect(sfxGain);
      dest = panner;
    }
    stepPanSign *= -1;
    playNoise(0.045, 700, vol, 0, 'lowpass', 300, dest);
    playTone('sine', 95, 68, 0.045, 0.035 + 0.015 * clampedSpeed, 0, dest);
  }

  function playJump() {
    playTone('triangle', 260, 580, 0.16, 0.13);
  }

  function playLane() {
    playTone('sine', 330, 440, 0.07, 0.06);
    playNoise(0.09, 1100, 0.05, 0, 'highpass');
  }

  function playDuck() {
    playTone('triangle', 320, 140, 0.12, 0.08);
    playNoise(0.32, 900, 0.10, 0, 'bandpass', 280);
  }

  function playKnifeWarn() {
    playTone('sine', 960, 1180, 0.08, 0.07);
  }

  function playKnifeWhistle() {
    playTone('sine', 1950, 380, 0.18, 0.11);
  }

  function playKnifeThunk() {
    playTone('triangle', 190, 62, 0.14, 0.16);
    playNoise(0.08, 900, 0.12);
  }

  function playNearMiss() {
    playTone('triangle', 520, 760, 0.09, 0.08);
  }

  function playLevelUp() {
    playTone('triangle', 440, 554.37, 0.12, 0.11, 0);
    playTone('triangle', 659.25, 880, 0.18, 0.12, 0.08);
  }

  function playThud() {
    playTone('sine', 150, 42, 0.24, 0.24);
    playNoise(0.22, 750, 0.2);
    for (const d of [0, 0.07, 0.15]) {
      playNoise(0.09, 1600, 0.045, d, 'bandpass');
    }
  }

  function playPickup() {
    if (!canPlay()) return;
    const now = ctx.currentTime;
    if (now - lastPickupTime < 1.1) {
      combo = Math.min(combo + 1, 7);
    } else {
      combo = 0;
    }
    lastPickupTime = now;
    const mul = Math.pow(2, CORN_LADDER[combo] / 12);
    playTone('triangle', 660 * mul, 880 * mul, 0.09, 0.12, 0);
    playTone('triangle', 990 * mul, 1320 * mul, 0.14, 0.11, 0.06);
  }

  function playWinJingle() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      playTone('triangle', f, f * 1.01, 0.22, 0.14, idx * 0.11);
    });
    setTimeout(playGobble, 340);
  }

  function playLoseJingle() {
    const notes = [392.0, 369.99, 349.23, 261.63];
    notes.forEach((f, idx) => {
      playTone('sawtooth', f, f * 0.9, 0.24, 0.1, idx * 0.16);
    });
    playThud();
  }

  function dangerSting() {
    if (!canPlay()) return;
    playTone('sine', 98, 90, 0.14, 0.08, 0);
    playTone('sine', 98, 86, 0.16, 0.08, 0.16);
    playTone('sine', 220, 218, 0.18, 0.04, 0);
    playTone('sine', 233, 231, 0.18, 0.04, 0);
  }

  function update(dt, state = {}) {
    const { danger = false, gap = 15 } = state;
    if (!danger || !canPlay()) {
      heartbeatTimer = 0;
      return;
    }
    heartbeatTimer -= dt;
    if (heartbeatTimer <= 0) {
      playTone('sine', 92, 58, 0.1, 0.11);
      heartbeatTimer = Math.max(0.3, Math.min(0.62, 0.26 + gap * 0.055));
    }
  }

  function scheduleBanjoPluck(freq, time, offBeat) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.004, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.025);

    const vol = offBeat ? 0.055 : 0.044;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);

    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  function scheduleBassNote(freq, time) {
    const oscSine = ctx.createOscillator();
    const oscTri = ctx.createOscillator();
    const gSine = ctx.createGain();
    const gTri = ctx.createGain();
    const gain = ctx.createGain();

    oscSine.type = 'sine';
    oscTri.type = 'triangle';
    oscSine.frequency.setValueAtTime(freq, time);
    oscTri.frequency.setValueAtTime(freq, time);
    gSine.gain.setValueAtTime(0.6, time);
    gTri.gain.setValueAtTime(0.4, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.07, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    oscSine.connect(gSine);
    oscTri.connect(gTri);
    gSine.connect(gain);
    gTri.connect(gain);
    gain.connect(musicGain);

    oscSine.start(time);
    oscTri.start(time);
    oscSine.stop(time + 0.18);
    oscTri.stop(time + 0.18);
  }

  function scheduleHarmonicaNote(freq, time) {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    const dur = 0.92;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.5, time);
    lfoGain.gain.setValueAtTime(4.0, time);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.028, time + 0.14);
    gain.gain.setValueAtTime(0.025, time + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(time);
    lfo.start(time);
    osc.stop(time + dur + 0.02);
    lfo.stop(time + dur + 0.02);
  }

  function scheduleMusicStep(stepIdx, loopIdx, time) {
    const melodyFreq = BANJO_PATTERN[stepIdx];
    if (melodyFreq > 0) {
      scheduleBanjoPluck(melodyFreq, time, stepIdx % 2 === 1);
    }

    const barStep = stepIdx % 8;
    if (barStep === 0 || barStep === 4) {
      const barIdx = Math.floor(stepIdx / 8);
      scheduleBassNote(BASS_ROOTS[barIdx], time);
    }

    if (loopIdx % 2 === 1) {
      const harmFreq = HARMONICA_CUES.get(stepIdx);
      if (harmFreq) {
        scheduleHarmonicaNote(harmFreq, time);
      }
    }
  }

  function tickMusic() {
    if (!canPlay() || !musicGain) {
      nextStepTime = 0;
      return;
    }
    const now = ctx.currentTime;
    if (nextStepTime === 0 || nextStepTime < now - 0.1) {
      nextStepTime = now + 0.02;
    }
    while (nextStepTime < now + SCHEDULE_AHEAD_S) {
      scheduleMusicStep(musicStep, musicLoop, nextStepTime);
      nextStepTime += STEP_DUR;
      musicStep += 1;
      if (musicStep >= 32) {
        musicStep = 0;
        musicLoop += 1;
      }
    }
  }

  function startMusic() {
    if (musicTimerId !== null) return;
    musicTimerId = setInterval(tickMusic, LOOKAHEAD_MS);
    tickMusic();
  }

  return {
    unlock,
    toggleMute,
    isMuted: () => muted,
    dangerSting,
    update,
    handleEvents(events) {
      for (const ev of events) {
        switch (ev.type) {
          case 'gobble':
            playGobble();
            break;
          case 'step':
            playStep(ev.speedNorm);
            break;
          case 'jump':
            playJump();
            break;
          case 'lane':
            playLane();
            break;
          case 'duck':
            playDuck();
            break;
          case 'knife_warn':
            playKnifeWarn();
            break;
          case 'knife_drop':
            playKnifeWhistle();
            break;
          case 'knife_thunk':
            playKnifeThunk();
            break;
          case 'nearmiss':
            playNearMiss();
            break;
          case 'level':
            playLevelUp();
            break;
          case 'corn':
            playPickup();
            break;
          case 'hit':
            playThud();
            break;
          case 'win':
            playWinJingle();
            break;
          case 'lose':
            playLoseJingle();
            break;
        }
      }
    },
  };
}
