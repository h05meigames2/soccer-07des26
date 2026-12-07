// Senja Derby — keyboard and mouse.
// One job: turn raw browser events into one tidy input snapshot per frame.

const KEYS = new Set();
let mouseX = 0;
let mouseY = 0;
let clickPoint = null; // {x, y} set by a mouse click, consumed once
let restartPressed = false;
let startPressed = false;

export function bindInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'KeyR' && !e.repeat) restartPressed = true;
    if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) startPressed = true;
    KEYS.add(e.code);
  });
  window.addEventListener('keyup', (e) => KEYS.delete(e.code));
  window.addEventListener('blur', () => KEYS.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    clickPoint = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
}

/**
 * One frame's input. `shoot` fires on Space, `pass` on X, a mouse click
 * shoots toward the clicked point, R restarts, Enter/Space starts.
 */
export function readInput() {
  let mx = 0;
  let my = 0;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) mx -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) mx += 1;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) my -= 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) my += 1;
  const len = Math.hypot(mx, my) || 1;
  const snap = {
    moveX: mx / len,
    moveY: my / len,
    moving: mx !== 0 || my !== 0,
    sprint: KEYS.has('ShiftLeft') || KEYS.has('ShiftRight'),
    shoot: KEYS.has('Space'),
    pass: KEYS.has('KeyX'),
    click: clickPoint,
    mouse: { x: mouseX, y: mouseY },
    restart: restartPressed,
    start: startPressed,
  };
  clickPoint = null;
  restartPressed = false;
  startPressed = false;
  return snap;
}

/** Clear held keys (used when the match restarts). */
export function clearInput() {
  KEYS.clear();
  clickPoint = null;
}
