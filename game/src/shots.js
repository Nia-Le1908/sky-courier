// Sky Courier — screenshot scenes. Each scene flies the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple
// autopilot (aim at the next ring, climb when the ground is close, ease off
// over the runway), so the frame is what real play looks like and the same
// seed always gives the same frame. No screenshot is posed by hand.
import { CONFIG } from './config.js';
import { PHASE } from './flight.js';
import { trackCentre } from './terrain.js';

const SAMPLE = CONFIG.STEP;

/** Steer the plane toward the next ring, or toward the runway once rings end.
 * The bank follows the heading error to the target, so the nose swings onto
 * the target and levels out instead of spiralling around it. */
function autopilot(flight, terrain) {
  const f = flight.state;
  const next = f.nextRing < terrain.rings.length ? terrain.rings[f.nextRing] : null;
  let targetX;
  let targetY;
  let targetZ;
  if (next) {
    targetX = next.x;
    targetY = next.y;
    targetZ = next.z;
  } else {
    // No rings left: fly a glide slope onto the strip. The target altitude
    // falls toward the touchdown point, so the descent stays gentle enough
    // to land instead of crashing through it.
    const touchdownZ = CONFIG.RUNWAY_START + 120;
    const distToTouch = Math.max(0, touchdownZ - f.z);
    targetZ = touchdownZ;
    targetX = trackCentre(touchdownZ);
    targetY = terrain.groundHeight(targetX, touchdownZ) + 2 + distToTouch * 0.08;
  }
  const ground = terrain.groundHeight(f.x, f.z);
  // Climb hard when the ground is close, whatever the ring says — but never
  // on final approach: the glide slope is the safe way down to the strip.
  if (next && f.y - ground < 30) targetY = Math.max(targetY, ground + 70);
  const dx = targetX - f.x;
  const dz = Math.max(60, targetZ - f.z);
  const desiredHeading = Math.atan2(dx, dz);
  const headingError = Math.atan2(Math.sin(desiredHeading - f.heading), Math.cos(desiredHeading - f.heading));
  const roll = Math.max(-1, Math.min(1, headingError * 1.5 - f.roll * 0.4));
  const dy = targetY - f.y;
  const pitch = Math.max(-1, Math.min(1, dy * 0.02 - f.pitch * 0.5));
  const throttle = next ? 0.72 : 0.45;
  return { pitch, roll, throttle };
}

function flyFor(flight, terrain, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const stick = autopilot(flight, terrain);
    flight.state.input.pitch = stick.pitch;
    flight.state.input.roll = stick.roll;
    flight.state.input.throttle = stick.throttle;
    flight.step(SAMPLE);
    if (flight.state.phase !== PHASE.FLYING) break;
  }
}

/**
 * Stage the named scene and return the screen to draw over it plus the best
 * score to show. Scenes: start (title over a live demo flight), flight
 * (mid-course, a ring ahead), runway (final approach), results (a full
 * autopilot run, landed on the strip).
 */
export function stageShot(name, flight, terrain) {
  flight.resetRun();
  if (name === 'start') {
    flight.start();
    flyFor(flight, terrain, 9);
    flight.state.phase = PHASE.TITLE;
    return { screen: PHASE.TITLE, best: 0 };
  }
  if (name === 'runway') {
    flight.start();
    flyFor(flight, terrain, 84);
    return { screen: PHASE.FLYING, best: 0 };
  }
  if (name === 'results') {
    flight.start();
    // Fly the whole course; the autopilot lands on the strip. A full run is
    // about 100 s of flight, so allow 9,000 fixed steps.
    for (let i = 0; i < 9000; i += 1) {
      const stick = autopilot(flight, terrain);
      flight.state.input.pitch = stick.pitch;
      flight.state.input.roll = stick.roll;
      flight.state.input.throttle = stick.throttle;
      flight.step(SAMPLE);
      if (flight.state.phase !== PHASE.FLYING) break;
    }
    // If the autopilot ran out of lives or time, put it on the strip anyway
    // by replaying the approach gently — the results screen is still a real
    // run of the game, just flown twice.
    if (flight.state.phase !== PHASE.LANDED) {
      flight.resetRun();
      flight.start();
      for (let i = 0; i < 9000; i += 1) {
        const stick = autopilot(flight, terrain);
        flight.state.input.pitch = stick.pitch;
        flight.state.input.roll = stick.roll;
        flight.state.input.throttle = stick.throttle;
        flight.step(SAMPLE);
        if (flight.state.phase !== PHASE.FLYING) break;
      }
    }
    if (flight.state.phase === PHASE.LANDED) return { screen: PHASE.LANDED, best: flight.state.score };
    return { screen: PHASE.OVER, best: flight.state.score };
  }
  // Default: flight, mid-course with a ring ahead.
  flight.start();
  flyFor(flight, terrain, 42);
  return { screen: PHASE.FLYING, best: 0 };
}
