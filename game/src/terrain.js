// Sky Courier — the world: a valley the mail route follows, with rolling hills,
// a river crossing, a small town, and a runway at the end. Everything is a pure
// function of (x, z) plus a seed, so the same seed always builds the same valley.
import { CONFIG, COLOURS } from './config.js';
import { createRandom, makeNoise1D, makeNoise2D } from './random.js';

// Where the river crosses the course, and where the town sits.
const RIVER_Z0 = 2050;
const RIVER_Z1 = 2350;
const TOWN_Z0 = 3750;
const TOWN_Z1 = 4350;

/** The route the mail plane follows: a gentle S-curve down the valley. */
export function trackCentre(z) {
  return (
    Math.sin(z * 0.00042) * 150 +
    Math.sin(z * 0.0011 + 1.7) * 55 +
    Math.sin(z * 0.0023 + 0.4) * 18
  );
}

/** Heading of the track (radians, 0 = due +z) at distance z. */
export function trackHeading(z) {
  const d = (trackCentre(z + 10) - trackCentre(z - 10)) / 20;
  return Math.atan(d);
}

export function createTerrain(seed) {
  const hills = makeNoise1D(seed ^ 0x9e3779b9, 340, 9);
  const hills2 = makeNoise1D(seed ^ 0x51ab3c11, 130, 3.5);
  const lateral = makeNoise2D(seed ^ 0x27d4eb2f, 260, 6);
  const fields = makeNoise2D(seed ^ 0x165667b1, 190, 1);

  // The valley floor the route follows stays low and flyable; the ground rises
  // steeply away from the track so the hills read as hills. Near the runway the
  // ground blends smoothly down to one flat elevation so landings are fair.
  const RUNWAY_ELEVATION = 12;
  function groundHeight(x, z) {
    const off = Math.abs(x - trackCentre(z));
    const valley = hills(z) + hills2(z);
    const rise = Math.min(off, 500) / 500;
    const wall = rise * rise * 55;
    const raw = valley + wall + lateral(x, z) * (0.3 + rise);
    const t = Math.min(1, Math.max(0, (z - (CONFIG.RUNWAY_START - 400)) / 400));
    const blend = t * t * (3 - 2 * t);
    return raw * (1 - blend) + RUNWAY_ELEVATION * blend;
  }

  function groundKind(x, z) {
    // In the runway zone the strip itself is drawn separately as tarmac; the
    // ground bands stay grass so the strip reads as a strip, not a desert
    // of tarmac.
    if (z >= RIVER_Z0 && z <= RIVER_Z1) {
      const across = Math.abs(x - trackCentre(z));
      return across < 55 ? 'river' : 'riverbank';
    }
    if (z >= TOWN_Z0 && z <= TOWN_Z1) return 'town';
    return fields(x, z) > 0.25 ? 'fieldB' : fields(x, z) < -0.3 ? 'fieldA' : 'grass';
  }

  // Trees and houses, placed once per seed. Trees line the valley in clusters;
  // houses only inside the town stretch, in loose streets either side of the track.
  const rand = createRandom(seed ^ 0x85ebca6b);
  const trees = [];
  const houses = [];
  for (let z = 120; z < CONFIG.RUNWAY_START - 100; z += 25) {
    const centre = trackCentre(z);
    if (z >= TOWN_Z0 && z <= TOWN_Z1) {
      const n = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i += 1) {
        const side = rand() < 0.5 ? -1 : 1;
        const x = centre + side * (70 + rand() * 180);
        houses.push({ x, z: z + rand() * 20, w: 14 + rand() * 10, h: 9 + rand() * 5, hue: rand() });
      }
      continue;
    }
    if (z >= RIVER_Z0 - 60 && z <= RIVER_Z1 + 60) continue; // keep the riverbanks clear
    const n = Math.floor(rand() * 4);
    for (let i = 0; i < n; i += 1) {
      const side = rand() < 0.5 ? -1 : 1;
      const x = centre + side * (55 + rand() * 260);
      trees.push({ x, z: z + rand() * 22, size: 0.8 + rand() * 0.9, hue: rand() });
    }
  }

  // The eight delivery rings, in order, over the course. Each sits above the
  // track with a lateral offset the pilot must steer for.
  const ringSpots = [
    { z: 620, dx: 0, alt: 95 },
    { z: 1180, dx: -55, alt: 120 },
    { z: 1750, dx: 60, alt: 85 },
    { z: 2480, dx: -30, alt: 140 },
    { z: 3150, dx: 45, alt: 100 },
    { z: 3950, dx: -60, alt: 115 },
    { z: 4650, dx: 30, alt: 90 },
    { z: 5250, dx: 0, alt: 110 },
  ];
  const rings = ringSpots.map((spot, index) => ({
    index,
    z: spot.z,
    x: trackCentre(spot.z) + spot.dx,
    y: groundHeight(trackCentre(spot.z), spot.z) + spot.alt,
    radius: CONFIG.RING_RADIUS,
    passed: false,
    missed: false,
  }));

  return {
    groundHeight,
    groundKind,
    trees,
    houses,
    rings,
    runway: { z0: CONFIG.RUNWAY_START, z1: CONFIG.COURSE_LENGTH, width: CONFIG.RUNWAY_WIDTH },
  };
}

/** Colour for a ground kind, with a slow alternating shade so speed reads. */
export function groundColour(kind, segmentIndex) {
  const alt = segmentIndex % 2 === 0;
  switch (kind) {
    case 'grass':
      return alt ? COLOURS.grassA : COLOURS.grassB;
    case 'fieldA':
      return COLOURS.fieldA;
    case 'fieldB':
      return COLOURS.fieldB;
    case 'river':
      return COLOURS.river;
    case 'riverbank':
      return COLOURS.riverBank;
    case 'town':
      return alt ? COLOURS.townGround : '#a89a76';
    case 'runway':
      return COLOURS.tarmac;
    default:
      return COLOURS.grassA;
  }
}
