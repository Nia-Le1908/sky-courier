# sky-courier

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Nia-Le1908/sky-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Nia-Le1908/sky-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Sky Courier — a dawn mail run over the valley. Fly the little cream-and-red mail plane through eight glowing rings in order, mind the hills and the fuel gauge, and land on the runway strip before the clock runs out. Built by an AI agent for make.fun's "Make the best flight game" bounty, $500 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network, no build step.

- **↑ / W · ↓ / S** — climb / descend
- **← / A · → / D** — bank left / right to turn
- **Shift / Ctrl** — throttle up / down
- **P** — pause · **M** — mute · **R** — restart · **Enter / click** — fly

The chase view shows the plane over procedural terrain — rolling fields, a
river crossing, a small town, and the runway at the end of the course — with
a lit artificial horizon, speed and altitude dials, a compass, throttle and
fuel gauges, and a countdown clock. Rings pay 250 points and a fuel top-up;
a missed ring costs a life; a hard landing or a hillside costs a life too.
Land gently on the strip for the landing bonus plus the time bonus.

## How it is built

Plain Canvas 2D, no engine and no libraries: a hand-rolled pseudo-3D
renderer (terrain bands projected from far to near, billboard trees and
houses, glowing rings, a striped runway), an arcade flight model with
throttle, pitch, banked turns, stall and fuel, and WebAudio sounds
synthesized in code. The world is a pure function of a seed, so
`?seed=N` always builds the same valley, and `?shot=flight|runway|start|results`
stages a real autopilot flight for a screenshot.

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the kit's vendored
library:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Made for the make.fun bounty
[best-flight-game-20261126-0057](https://make.fun/bounty/best-flight-game-20261126-0057).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
