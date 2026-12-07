// Harbor Cup: keyboard and mouse input. The game reads a single input
// snapshot each step: a move vector, sprint, and edge-triggered actions
// (pass, shoot pressed/released, tackle, confirm, pause, mute).
export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_SHOOT_PRESS = 4;
export const ACTION_SHOOT_RELEASE = 8;
export const ACTION_TACKLE = 16;
export const ACTION_PAUSE = 32;
export const ACTION_MUTE = 64;

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let shootHeld = false;
  let shootHeldTime = 0;
  const pointer = { x: 0, y: 0, inside: false, clicked: false, clickX: 0, clickY: 0 };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') { actions |= ACTION_SHOOT_PRESS; shootHeld = true; event.preventDefault(); }
    if (event.code === 'KeyX' || event.code === 'KeyK') actions |= ACTION_PASS;
    if (event.code === 'KeyC' || event.code === 'KeyZ') actions |= ACTION_TACKLE;
    if (event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') { actions |= ACTION_SHOOT_RELEASE; shootHeld = false; }
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    pointer.clickX = p.x;
    pointer.clickY = p.y;
    pointer.clicked = true;
    // A mouse click also passes (toward the click) while playing.
    actions |= ACTION_PASS;
  });
  window.addEventListener('blur', () => keys.clear());

  return {
    pointer,
    shootHeldTime() { return shootHeldTime; },
    /** Read and clear this frame's snapshot; `dt` is the frame length. */
    take(dt) {
      let mx = 0;
      let my = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (d) { mx += d[0]; my += d[1]; }
      }
      const len = Math.hypot(mx, my) || 1;
      if (shootHeld) shootHeldTime += dt;
      else shootHeldTime = 0;
      const snapshot = {
        moveX: mx / len,
        moveY: my / len,
        moving: mx !== 0 || my !== 0,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        actions,
        pointer: { ...pointer },
      };
      actions = 0;
      pointer.clicked = false;
      return snapshot;
    },
    /** Feed a synthetic snapshot (used by the screenshot autopilot). */
    inject(snapshot) {
      return snapshot;
    },
  };
}
