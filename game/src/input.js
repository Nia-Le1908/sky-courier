// Sky Courier — keyboard and pointer input. Arrow keys or WASD fly the plane,
// Shift / Control work the throttle, P pauses, M mutes, R restarts, Enter starts.
// The canvas also takes clicks for the title and results buttons.
export const ACTION = {
  START: 'start',
  PAUSE: 'pause',
  RESTART: 'restart',
  MUTE: 'mute',
};

export function createInput(canvas, onAction) {
  const keys = new Set();
  const state = { pitch: 0, roll: 0, throttle: null, throttleHeld: false };

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === 'Enter' || key === ' ') onAction(ACTION.START);
    else if (key === 'p' || key === 'Escape') onAction(ACTION.PAUSE);
    else if (key === 'r') onAction(ACTION.RESTART);
    else if (key === 'm') onAction(ACTION.MUTE);
  }

  function onKeyUp(event) {
    keys.delete(keyName(event));
  }

  function onPointerDown(event) {
    onAction(ACTION.START);
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  // Read the stick every frame. Throttle is a held control: Shift raises it,
  // Control lowers it; main.js keeps the held value and hands it to the flight
  // model each frame.
  function read() {
    const up = keys.has('ArrowUp') || keys.has('w');
    const down = keys.has('ArrowDown') || keys.has('s');
    const left = keys.has('ArrowLeft') || keys.has('a');
    const right = keys.has('ArrowRight') || keys.has('d');
    state.pitch = (up ? 1 : 0) + (down ? -1 : 0);
    state.roll = (right ? 1 : 0) + (left ? -1 : 0);
    const throttleUp = keys.has('Shift');
    const throttleDown = keys.has('Control');
    state.throttleDelta = (throttleUp ? 1 : 0) + (throttleDown ? -1 : 0);
    return state;
  }

  return { read, keys };
}
