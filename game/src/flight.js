// Sky Courier — the plane and the mission. Arcade flight: throttle sets speed,
// pitch sets climb, bank turns the nose. Rings in order, then a runway landing.
// Every step is fixed-size (CONFIG.STEP) so the game plays the same at any
// frame rate and a screenshot staged from a seed is reproducible.
import { CONFIG } from './config.js';
import { trackCentre, trackHeading } from './terrain.js';

export const PHASE = {
  TITLE: 'title',
  FLYING: 'flying',
  PAUSED: 'paused',
  CRASHED: 'crashed',
  LANDED: 'landed',
  OVER: 'over',
};

export function createFlight(terrain, seed) {
  const startZ = 0;
  const startX = trackCentre(startZ);
  const startY = terrain.groundHeight(startX, startZ) + CONFIG.START_ALTITUDE;

  const state = {
    phase: PHASE.TITLE,
    x: startX,
    y: startY,
    z: startZ,
    heading: trackHeading(startZ),
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: CONFIG.FUEL_MAX,
    lives: CONFIG.LIVES,
    score: 0,
    timeLeft: CONFIG.TIME_LIMIT,
    ringsHit: 0,
    ringsMissed: 0,
    nextRing: 0,
    elapsed: 0,
    message: '',
    messageUntil: 0,
    crashTimer: 0,
    landedStats: null,
    // Input, filled in by main.js each frame: { pitch: -1..1, roll: -1..1, throttle: 0..1|null }
    input: { pitch: 0, roll: 0, throttle: null },
  };

  function resetRun() {
    state.x = startX;
    state.y = startY;
    state.z = startZ;
    state.heading = trackHeading(startZ);
    state.pitch = 0;
    state.roll = 0;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = CONFIG.FUEL_MAX;
    state.lives = CONFIG.LIVES;
    state.score = 0;
    state.timeLeft = CONFIG.TIME_LIMIT;
    state.ringsHit = 0;
    state.ringsMissed = 0;
    state.nextRing = 0;
    state.elapsed = 0;
    state.landedStats = null;
    state.message = '';
    for (const ring of terrain.rings) {
      ring.passed = false;
      ring.missed = false;
    }
  }

  function say(text, seconds) {
    state.message = text;
    state.messageUntil = state.elapsed + seconds;
  }

  function respawn() {
    // Back to the last ring collected (or the start), wings level, gentle speed.
    const anchor = state.nextRing > 0 ? terrain.rings[state.nextRing - 1] : null;
    const z = anchor ? anchor.z + 30 : startZ;
    state.x = trackCentre(z);
    state.z = z;
    state.y = terrain.groundHeight(state.x, z) + 90;
    state.heading = trackHeading(z);
    state.pitch = 0;
    state.roll = 0;
    state.speed = 45;
    state.throttle = 0.55;
    state.fuel = Math.min(CONFIG.FUEL_MAX, state.fuel + CONFIG.FUEL_RESPAWN);
    state.phase = PHASE.FLYING;
    say('Back in the air — mind the hills', 2.5);
  }

  function crash(reason) {
    state.lives -= 1;
    state.phase = PHASE.CRASHED;
    state.crashTimer = 1.6;
    state.crashReason = reason;
    if (state.lives <= 0) {
      state.phase = PHASE.OVER;
      state.overReason = reason;
    }
  }

  function land() {
    const timeBonus = Math.round(state.timeLeft) * CONFIG.TIME_BONUS_PER_SECOND;
    const smooth = state.speed < 45 ? 150 : 0;
    state.score += CONFIG.LANDING_POINTS + timeBonus + smooth;
    state.phase = PHASE.LANDED;
    state.message = ''; // no stale warning over the results screen
    state.landedStats = {
      rings: state.ringsHit,
      ringsTotal: CONFIG.RING_COUNT,
      timeLeft: Math.round(state.timeLeft),
      timeBonus,
      smooth,
      score: state.score,
    };
  }

  function checkRings(prevZ) {
    for (let i = state.nextRing; i < terrain.rings.length; i += 1) {
      const ring = terrain.rings[i];
      if (prevZ < ring.z && state.z >= ring.z) {
        const dx = state.x - ring.x;
        const dy = state.y - ring.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= ring.radius) {
          ring.passed = true;
          state.ringsHit += 1;
          state.nextRing = i + 1;
          state.score += CONFIG.RING_POINTS;
          state.fuel = Math.min(CONFIG.FUEL_MAX, state.fuel + CONFIG.FUEL_PER_RING);
          say(`Ring ${i + 1} of ${CONFIG.RING_COUNT} — +${CONFIG.RING_POINTS}`, 2);
          return 'ring';
        }
        ring.missed = true;
        state.ringsMissed += 1;
        state.nextRing = i + 1;
        state.score = Math.max(0, state.score - CONFIG.MISS_PENALTY);
        state.lives -= 1;
        say(`Missed ring ${i + 1} — a life lost`, 2.5);
        if (state.lives <= 0) {
          state.phase = PHASE.OVER;
          state.overReason = 'missed';
          return 'missed';
        }
        return 'missed';
      }
      break; // rings are in order; only the next one can be crossed now
    }
    return null;
  }

  function checkRunway() {
    if (state.z < CONFIG.RUNWAY_START) return;
    const ground = terrain.groundHeight(state.x, state.z);
    const overStrip = Math.abs(state.x - trackCentre(state.z)) <= CONFIG.RUNWAY_WIDTH / 2;
    const heightAbove = state.y - ground;
    if (!overStrip || heightAbove > 6) return;
    // Touchdown: gentle descent and modest speed lands; anything else is a crash.
    const descent = -Math.sin(state.pitch) * state.speed;
    if (state.speed <= 58 && descent <= 6 && Math.abs(state.roll) < 0.35) {
      land();
    } else {
      crash('runway');
    }
  }

  function step(dt) {
    if (state.phase === PHASE.CRASHED) {
      state.crashTimer -= dt;
      if (state.crashTimer <= 0 && state.lives > 0) respawn();
      return null;
    }
    if (state.phase !== PHASE.FLYING) return null;

    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = PHASE.OVER;
      state.overReason = 'time';
      return 'time';
    }

    const input = state.input;
    // Throttle: the stick sets it directly; empty tanks force idle.
    if (input.throttle !== null) state.throttle = input.throttle;
    if (state.fuel <= 0) state.throttle = 0;
    const targetSpeed = state.throttle * CONFIG.MAX_SPEED;
    state.speed += Math.min(1, Math.max(-1, (targetSpeed - state.speed) / CONFIG.ACCEL)) * CONFIG.ACCEL * dt;
    state.speed = Math.max(0, state.speed);

    // Roll toward the stick, then bank turns the nose: banking right (positive
    // roll) swings the heading toward +x, which is right of the direction of
    // flight, and banking left swings it the other way.
    const targetRoll = input.roll * CONFIG.MAX_ROLL;
    const rollDelta = Math.max(-CONFIG.ROLL_RATE * dt, Math.min(CONFIG.ROLL_RATE * dt, targetRoll - state.roll));
    state.roll += rollDelta;
    state.heading += state.roll * CONFIG.TURN_RATE * dt;

    // Pitch toward the stick; climbing bleeds speed, diving gains it.
    const targetPitch = input.pitch * CONFIG.MAX_PITCH;
    state.pitch += Math.max(-1.6 * dt, Math.min(1.6 * dt, targetPitch - state.pitch));
    if (state.speed < CONFIG.MIN_SPEED) {
      state.pitch = Math.max(state.pitch - 0.9 * dt, -CONFIG.MAX_PITCH); // stall: the nose drops
    }
    if (state.y > CONFIG.CEILING) {
      state.pitch = Math.min(state.pitch, -0.12); // soft ceiling pushes the nose down
    }

    const climb = Math.sin(state.pitch) * state.speed;
    state.y += climb * dt;
    // Speed trades with height: climb costs speed, descent returns it.
    state.speed = Math.max(0, state.speed - climb * 0.055 * dt);
    const forward = Math.cos(state.pitch) * state.speed;
    state.x += Math.sin(state.heading) * forward * dt;
    state.z += Math.cos(state.heading) * forward * dt;

    // Fuel burns with throttle.
    state.fuel = Math.max(0, state.fuel - state.throttle * CONFIG.FUEL_DRAIN * dt);

    // Course end: past the runway without landing is a missed approach.
    if (state.z >= CONFIG.COURSE_LENGTH) {
      state.phase = PHASE.OVER;
      state.overReason = 'overshoot';
      return 'overshoot';
    }

    const prevZ = state.z - forward * dt;
    const ringEvent = checkRings(prevZ);
    if (state.phase !== PHASE.FLYING) return ringEvent;

    checkRunway();
    if (state.phase !== PHASE.FLYING) return state.phase === PHASE.LANDED ? 'landed' : null;

    // Terrain: the ground is a hard limit.
    const ground = terrain.groundHeight(state.x, state.z);
    if (state.y <= ground + 1.5) {
      crash('terrain');
      return 'crash';
    }
    if (state.y - ground < 18 && state.phase === PHASE.FLYING) {
      say('TERRAIN — PULL UP', 0.6);
    }
    return null;
  }

  function start() {
    resetRun();
    state.phase = PHASE.FLYING;
    state.throttle = 0.55;
    state.speed = CONFIG.START_SPEED;
    say('Parcel run — fly the rings, land on the strip', 3);
  }

  return { state, step, start, resetRun, respawn, say, PHASE };
}
