// Sky Courier — shared tuning numbers. One place for every magic number so the
// flight model, the renderer and the screenshots all agree.
export const CONFIG = {
  // World: forward is +z, the course runs from z=0 to COURSE_LENGTH.
  SEGMENT_LENGTH: 25, // metres per terrain segment
  COURSE_LENGTH: 6000, // metres; the runway occupies the last 400 m
  RUNWAY_START: 5600,
  RUNWAY_WIDTH: 44,
  DRAW_SEGMENTS: 110, // how far ahead the renderer draws (2,750 m)
  GROUND_HALF_WIDTH: 420, // metres of terrain drawn either side of the track

  // Flight envelope
  MIN_SPEED: 22, // m/s; below this the nose drops
  MAX_SPEED: 92, // m/s at full throttle, level flight
  CRUISE_SPEED: 55,
  CLIMB_RATE: 14, // m/s of vertical speed at full climb
  SINK_RATE: 18, // m/s of vertical speed at full descent
  TURN_RATE: 0.55, // rad/s of heading change at full bank
  ROLL_RATE: 2.6, // rad/s the wings roll toward the stick
  MAX_ROLL: 1.05, // rad of bank
  MAX_PITCH: 0.5, // rad nose up / down
  ACCEL: 9, // m/s^2 toward the throttle's target speed
  CEILING: 280, // m; soft ceiling, the nose is pushed down above it
  START_ALTITUDE: 85,
  START_SPEED: 48,

  // Mission
  RING_COUNT: 8,
  RING_RADIUS: 19, // m; the plane must pass inside this of the ring centre
  TIME_LIMIT: 240, // seconds
  LIVES: 3,
  FUEL_MAX: 100,
  FUEL_DRAIN: 0.32, // units per second at full throttle
  FUEL_PER_RING: 14,
  FUEL_RESPAWN: 35,
  RING_POINTS: 250,
  LANDING_POINTS: 500,
  TIME_BONUS_PER_SECOND: 5,
  MISS_PENALTY: 100,

  // Camera
  CAMERA_BACK: 26, // m behind the plane
  CAMERA_UP: 7, // m above the plane
  FOCAL: 1.15, // focal length in screen-height units

  STEP: 1 / 60, // fixed simulation step
};

export const COLOURS = {
  skyTop: '#7fb2e8',
  skyMid: '#bcd9f2',
  skyHorizon: '#ffe9c4',
  sun: '#fff3c4',
  grassA: '#6fae4e',
  grassB: '#5d9c42',
  fieldA: '#8fb84f',
  fieldB: '#c2a95c',
  river: '#4f8fc9',
  riverBank: '#cbb98a',
  townGround: '#b9a684',
  tarmac: '#4a4d52',
  tarmacLine: '#f2f2e8',
  ridgeFar: '#8fa8c8',
  ridgeNear: '#6f8aa8',
  planeCream: '#f6ead2',
  planeRed: '#c8442c',
  planeDark: '#3a3f45',
  gold: '#ffc93c',
  ringNext: '#ffd94d',
  ringLater: '#7fd4ff',
  ringDone: '#7be382',
  hudPanel: 'rgba(8, 22, 34, 0.58)',
  hudText: '#f4f8fb',
  hudAmber: '#ffc93c',
  hudRed: '#ff5d47',
};
