// Sky Courier — boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between six
// screens: title, flying, paused, crashed, landed and over.
//
// ?seed=N fixes the world. ?shot=flight|runway|start|results (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CONFIG } from './config.js';
import { createTerrain } from './terrain.js';
import { createFlight, PHASE } from './flight.js';
import { createRenderer } from './render.js';
import { createInput, ACTION } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'skycourier.best';
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261127;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const terrain = createTerrain(seed);
const flight = createFlight(terrain, seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

// Debug handle for local playtesting (the parent agent's checks read the
// live state through this; it changes nothing about the game itself).
window.__sky = { flight, terrain, get screen() { return screen; } };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

let screen = PHASE.TITLE;
let best = readBest();
let heldThrottle = 0.55;
let muted = false;

function announce(text) {
  status.textContent = text;
}

function startRun() {
  audio.unlock();
  audio.click();
  heldThrottle = 0.55;
  flight.start();
  screen = PHASE.FLYING;
  announce('Flying — follow the rings to the runway');
}

function onAction(action) {
  if (action === ACTION.MUTE) {
    muted = !muted;
    audio.setMuted(muted);
    return;
  }
  if (action === ACTION.START) {
    if (screen === PHASE.TITLE || screen === PHASE.OVER || screen === PHASE.LANDED) {
      startRun();
    } else if (screen === PHASE.PAUSED) {
      screen = PHASE.FLYING;
    }
    return;
  }
  if (action === ACTION.PAUSE) {
    if (screen === PHASE.FLYING) screen = PHASE.PAUSED;
    else if (screen === PHASE.PAUSED) screen = PHASE.FLYING;
    return;
  }
  if (action === ACTION.RESTART) {
    startRun();
  }
}

const input = createInput(canvas, onAction);

function runShot(name) {
  const scene = stageShot(name, flight, terrain);
  screen = scene.screen;
  best = Math.max(best, scene.best);
  let painted = 0;
  function paint() {
    renderer.draw({ terrain, flight, screen, time: flight.state.elapsed, best });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();
  let accumulator = 0;
  let lastEvent = null;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const stick = input.read();

    // The flight module also counts the crash timer down while crashed, so it
    // steps in both states; everywhere else the world stands still.
    if (screen === PHASE.FLYING || screen === PHASE.CRASHED) {
      heldThrottle = Math.max(0, Math.min(1, heldThrottle + stick.throttleDelta * elapsed * 0.9));
      flight.state.input.pitch = stick.pitch;
      flight.state.input.roll = stick.roll;
      flight.state.input.throttle = heldThrottle;
      accumulator += elapsed;
      while (accumulator >= CONFIG.STEP) {
        accumulator -= CONFIG.STEP;
        const event = flight.step(CONFIG.STEP);
        if (event === 'ring') audio.ring();
        else if (event === 'missed') audio.missed();
        else if (event === 'crash') audio.crash();
        else if (event === 'landed') {
          audio.land();
          if (flight.state.score > best) {
            best = flight.state.score;
            saveBest(best);
          }
        } else if (event === 'time' || event === 'overshoot') {
          if (flight.state.score > best) {
            best = flight.state.score;
            saveBest(best);
          }
        }
        lastEvent = event || lastEvent;
      }
      // The flight module owns the phase; the screen follows it.
      if (flight.state.phase === PHASE.CRASHED) screen = PHASE.CRASHED;
      else if (flight.state.phase === PHASE.LANDED) screen = PHASE.LANDED;
      else if (flight.state.phase === PHASE.OVER) screen = PHASE.OVER;
      else if (flight.state.phase === PHASE.FLYING) screen = PHASE.FLYING;
    }

    audio.engine(flight.state.throttle, screen === PHASE.FLYING);
    renderer.draw({ terrain, flight, screen, time: flight.state.elapsed, best });
  }

  window.addEventListener('resize', () => renderer.resize());
  announce('Sky Courier — press Enter or click to fly');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
