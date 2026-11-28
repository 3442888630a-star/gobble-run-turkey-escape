# Gobble Run: The Great Turkey Escape

[![Competition](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![Rank](https://make.fun/badge/turkey-run-game-01/3442888630a-star/gobble-run-turkey-escape/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![Reward](https://make.fun/badge/turkey-run-game-01/3442888630a-star/gobble-run-turkey-escape/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

A Subway-Surfers-style 3D chase runner in the browser. Thanksgiving is coming and Farmer Hank has his net and cleaver ready — you are the turkey. Dodge ovens, fences and falling cleavers across three levels (Farm → Market Town → Pine Forest), grab corn to keep your lead, and reach the forest to escape. Get caught, and it's the stew pot.

## How to play

Open `game/index.html` in a desktop browser (or run `serve.ts`) and press Enter.

- ← / → or A / D — switch lanes (the turkey leans into it)
- ↑ / W / Space — jump (wings flap)
- ↓ / S — slide / duck
- M — mute

Three lives. Stumble and Hank closes in — the lead meter at the top right shows how close he is.

## Tech

Three.js (vendored), real GLB character models with procedural node animation (wing flaps, lane lean, tail sway, farmer arm swings), dynamic shadows and dusk lighting that shifts per level, and a fully procedural WebAudio soundtrack — footsteps, corn pickups that climb a scale, a heartbeat when Hank gets close, and a banjo-style farm loop. No build step, no network calls: everything under `game/` is static.
