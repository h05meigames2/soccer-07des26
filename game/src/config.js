// Senja Derby — shared constants and tiny helpers.
// One job: every number and helper the other modules agree on.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch rectangle, in canvas pixels.
export const PITCH = { x: 70, y: 96, w: 1140, h: 528 };
export const GOAL_HALF = 62; // half the height of a goal mouth
export const GOAL_DEPTH = 26; // how far the net sticks out past the line
export const MATCH_SECONDS = 120; // a 2:00 match
export const PLAYER_R = 13;
export const BALL_R = 8;

export const TEAM_RED = {
  name: 'Merah Senja',
  short: 'MER',
  shirt: '#e5484d',
  trim: '#ffffff',
  shorts: '#7a1f22',
  attacks: 1, // red attacks the right-hand goal
};

export const TEAM_BLUE = {
  name: 'Biru Ombak',
  short: 'OMB',
  shirt: '#2f6fed',
  trim: '#ffffff',
  shorts: '#173a7d',
  attacks: -1, // blue attacks the left-hand goal
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Small deterministic generator (mulberry32) so screenshots replay exactly. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Format seconds left as M:SS for the scoreboard clock. */
export function clockText(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
