// Entrypoint for "Gobble Run: The Great Turkey Escape" (Node 22, zero runtime dependencies).
//
// Game overview:
//   A pseudo-3D three-lane runner built with plain HTML5 Canvas and ES modules under game/
//   (plus procedural Web Audio in game/src/audio.js). You guide a fleeing turkey 1,000 metres
//   down a dusk farm track toward the forest—switching lanes, jumping fences, ducking, dodging
//   obstacles and plunging knives, and grabbing corn cobs to keep Farmer Hank behind you.
//
// Dossier packaging:
//   Copies game/ and screenshots/ into the output directory (MAKEFUN_OUTPUT_DIR or /output)
//   and calls buildDossier from ./vendor/makefun-game.ts under the competition size/file caps
//   to generate dossier.json.
//
// Local usage:
//   Play locally:   node serve.ts  (then visit http://localhost:8080)
//   Build dossier:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`Gobble Run: The Great Turkey Escape packaged into "${out}" (dossier.json written).`);
