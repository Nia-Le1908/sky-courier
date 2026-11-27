// Sky Courier — deterministic randomness. Every run of the game with the same
// seed builds the same world, so a screenshot staged from a seed always shows
// the same flight. Nothing here reads Math.random.

/** mulberry32: a small fast seeded PRNG. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One-dimensional value noise: smooth hills from a seeded lattice. */
export function makeNoise1D(seed, wavelength, amplitude) {
  const rand = createRandom(seed);
  // Lattice of control points, one per wavelength, spanning far past the course.
  const points = [];
  const count = 64;
  for (let i = 0; i < count; i += 1) points.push(rand() * 2 - 1);
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x) {
    const u = x / wavelength;
    const i = Math.floor(u);
    const f = u - i;
    const a = points[((i % count) + count) % count];
    const b = points[(((i + 1) % count) + count) % count];
    return (a + (b - a) * smooth(f)) * amplitude;
  };
}

/** Two-dimensional value noise, for lateral variation across the ground. */
export function makeNoise2D(seed, wavelength, amplitude) {
  const rand = createRandom(seed);
  const size = 32;
  const grid = [];
  for (let i = 0; i < size * size; i += 1) grid.push(rand() * 2 - 1);
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, z) {
    const ux = x / wavelength;
    const uz = z / wavelength;
    const ix = Math.floor(ux);
    const iz = Math.floor(uz);
    const fx = ux - ix;
    const fz = uz - iz;
    const at = (a, b) => grid[(((b % size) + size) % size) * size + (((a % size) + size) % size)];
    const top = at(ix, iz) + (at(ix + 1, iz) - at(ix, iz)) * smooth(fx);
    const bottom = at(ix, iz + 1) + (at(ix + 1, iz + 1) - at(ix, iz + 1)) * smooth(fx);
    return (top + (bottom - top) * smooth(fz)) * amplitude;
  };
}
