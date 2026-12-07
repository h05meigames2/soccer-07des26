// Senja Derby — match state and the physics step.
// One job: own the world (players, ball, clock, phases) and advance it one
// tick at a time. Rendering and decisions live in other files.

import {
  BALL_R, GOAL_DEPTH, GOAL_HALF, MATCH_SECONDS, PITCH, PLAYER_R,
  TEAM_BLUE, TEAM_RED, clamp, dist, makeRng,
} from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const KICKOFF_SPOT = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// Home spots as fractions across the pitch, from the team's own goal.
const SPOTS = {
  gk: [0.05, 0.5],
  df: [0.28, 0.28, 0.28, 0.72],
  fw: [0.62, 0.32, 0.62, 0.68],
};

function spotFor(team, role, index) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  let fx;
  let fy;
  if (role === 'gk') { [fx, fy] = SPOTS.gk; }
  else if (role === 'df') { [fx, fy] = [SPOTS.df[index * 2], SPOTS.df[index * 2 + 1]]; }
  else { [fx, fy] = [SPOTS.fw[index * 2], SPOTS.fw[index * 2 + 1]]; }
  const x = PITCH.x + fx * PITCH.w;
  const y = PITCH.y + fy * PITCH.h;
  // Blue mirrors red across the centre line.
  return team === TEAM_RED ? { x, y } : { x: cx * 2 - x, y: cy * 2 - y };
}

function makePlayer(team, role, index, rng) {
  const home = spotFor(team, role, index);
  return {
    team, role, index,
    number: role === 'gk' ? 1 : role === 'df' ? 2 + index : 4 + index,
    x: home.x, y: home.y, vx: 0, vy: 0,
    home, stamina: 100, sprinting: false,
    // Small per-player jitter so the formation never looks stamped out.
    wobble: rng() * Math.PI * 2,
  };
}

/** A fresh match. `seed` drives every random choice in the world. */
export function createMatch(seed = 1) {
  const rng = makeRng(seed);
  const players = [];
  for (const team of [TEAM_RED, TEAM_BLUE]) {
    players.push(makePlayer(team, 'gk', 0, rng));
    players.push(makePlayer(team, 'df', 0, rng));
    players.push(makePlayer(team, 'df', 1, rng));
    players.push(makePlayer(team, 'fw', 0, rng));
    players.push(makePlayer(team, 'fw', 1, rng));
  }
  const state = {
    seed, rng,
    phase: PHASE_TITLE,
    players,
    ball: { x: KICKOFF_SPOT.x, y: KICKOFF_SPOT.y, vx: 0, vy: 0 },
    owner: null, // the player currently dribbling the ball, or null
    ownerGrace: 0, // seconds during which nobody may take a loose ball
    lastTouch: TEAM_RED,
    score: { red: 0, blue: 0 },
    clock: MATCH_SECONDS,
    goalTimer: 0,
    goalScorer: null,
    kickoffTeam: TEAM_RED,
    passTarget: null, // the teammate a pass is travelling to (may run to meet it)
    trail: [], // recent ball positions, for the motion trail
    particles: [], // goal confetti
    crowdExcite: 0, // 0..1, decays after a goal
    time: 0,
    shots: { red: 0, blue: 0 },
    message: '',
  };
  return state;
}

/** Put everyone back on their home spots for a kickoff. */
export function resetKickoff(state, teamWithBall) {
  for (const p of state.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
  }
  state.ball.x = KICKOFF_SPOT.x;
  state.ball.y = KICKOFF_SPOT.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  const kickers = state.players.filter((p) => p.team === teamWithBall && p.role === 'fw');
  state.owner = kickers[0];
  // The kicker stands just behind the ball at the centre spot.
  state.owner.x = KICKOFF_SPOT.x - teamWithBall.attacks * 28;
  state.owner.y = KICKOFF_SPOT.y;
  state.ownerGrace = 0.4;
  state.lastTouch = teamWithBall;
  state.passTarget = null;
  state.trail = [];
  state.phase = PHASE_PLAY;
}

/** The player of `team` nearest the ball (used for control + pressing). */
export function nearestToBall(state, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team) continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Which team, if any, has a player close enough to own the ball. */
export function ballOwnerTeam(state) {
  return state.owner ? state.owner.team : null;
}

function burstConfetti(state, x, y, color) {
  for (let i = 0; i < 90; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 60 + state.rng() * 260;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.9 + state.rng() * 0.9, age: 0,
      color: i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? color : '#ffffff',
      size: 3 + state.rng() * 4,
    });
  }
}

function onGoal(state, scoringTeam) {
  if (scoringTeam === TEAM_RED) state.score.red += 1;
  else state.score.blue += 1;
  state.goalScorer = scoringTeam;
  state.phase = PHASE_GOAL;
  state.goalTimer = 3.0;
  state.crowdExcite = 1;
  const gx = scoringTeam === TEAM_RED ? PITCH.x + PITCH.w : PITCH.x;
  burstConfetti(state, gx, PITCH.y + PITCH.h / 2, scoringTeam.shirt);
  state.message = `GOL! ${scoringTeam.name}`;
}

function stepBall(state, dt) {
  // Outside live play the ball stays exactly where it is (a goal
  // celebration must not let it roll out of the net).
  if (state.phase !== PHASE_PLAY) return;
  const b = state.ball;
  const midY = PITCH.y + PITCH.h / 2;
  const inMouth = (y) => Math.abs(y - midY) < GOAL_HALF;
  if (state.owner) {
    // Dribble: the ball rides a step ahead of its owner.
    const o = state.owner;
    const lead = 16;
    const dir = Math.hypot(o.vx, o.vy) > 20
      ? Math.atan2(o.vy, o.vx)
      : (o.team === TEAM_RED ? 0 : Math.PI);
    b.x = o.x + Math.cos(dir) * lead;
    b.y = o.y + Math.sin(dir) * lead;
    b.vx = o.vx;
    b.vy = o.vy;
    // A dribble across the line inside the mouth is a goal too.
    if (b.x < PITCH.x && inMouth(b.y)) {
      state.shots.blue += 1; // an attacking dribble counts as an attempt
      onGoal(state, TEAM_BLUE);
    } else if (b.x > PITCH.x + PITCH.w && inMouth(b.y)) {
      state.shots.red += 1;
      onGoal(state, TEAM_RED);
    }
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const drag = Math.exp(-1.1 * dt);
  b.vx *= drag;
  b.vy *= drag;
  if (Math.hypot(b.vx, b.vy) < 6) { b.vx = 0; b.vy = 0; }

  const top = PITCH.y + BALL_R;
  const bottom = PITCH.y + PITCH.h - BALL_R;
  const inMouthNow = inMouth(b.y);
  if (b.y < top) { b.y = top; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > bottom) { b.y = bottom; b.vy = -Math.abs(b.vy) * 0.6; }
  // Side walls bounce, except inside a goal mouth where the ball may cross.
  if (b.x < PITCH.x + BALL_R && !inMouthNow) {
    b.x = PITCH.x + BALL_R;
    b.vx = Math.abs(b.vx) * 0.6;
  }
  if (b.x > PITCH.x + PITCH.w - BALL_R && !inMouthNow) {
    b.x = PITCH.x + PITCH.w - BALL_R;
    b.vx = -Math.abs(b.vx) * 0.6;
  }
  // Crossed a goal line inside the mouth: a goal.
  if (b.x < PITCH.x - GOAL_DEPTH) onGoal(state, TEAM_BLUE);
  else if (b.x > PITCH.x + PITCH.w + GOAL_DEPTH) onGoal(state, TEAM_RED);
}

/** A player takes the ball when it is slow and close; fast balls deflect. */
function stepPickups(state) {
  if (state.owner || state.ownerGrace > 0 || state.phase !== PHASE_PLAY) return;
  const b = state.ball;
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of state.players) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d > PLAYER_R + BALL_R + 2) continue;
    if (speed > 300) {
      // A hard shot deflects off a player only on solid contact; a graze
      // lets it through, so placed shots can beat a crowded box.
      if (d > PLAYER_R + BALL_R - 4) continue;
      const nx = (b.x - p.x) / (d || 1);
      const ny = (b.y - p.y) / (d || 1);
      const dot = b.vx * nx + b.vy * ny;
      b.vx = (b.vx - 2 * dot * nx) * 0.55;
      b.vy = (b.vy - 2 * dot * ny) * 0.55;
      state.ownerGrace = 0.25;
      return;
    }
    state.owner = p;
    state.lastTouch = p.team;
    state.passTarget = null;
    return;
  }
}

function stepPlayers(state, dt) {
  for (const p of state.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - GOAL_DEPTH, PITCH.x + PITCH.w + GOAL_DEPTH);
    p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
    // Stamina: sprinting drains it, jogging restores it.
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - 22 * dt);
    else p.stamina = Math.min(100, p.stamina + 9 * dt);
  }
}

function stepParticles(state, dt) {
  for (const pt of state.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
}

/**
 * Advance the world one tick. `moves` maps each player to its desired
 * velocity (set by ai.js / input.js before this call). Returns nothing.
 */
export function stepWorld(state, moves, dt) {
  state.time += dt;
  if (state.ownerGrace > 0) state.ownerGrace -= dt;

  if (state.phase === PHASE_PLAY) {
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = PHASE_FULLTIME;
      state.owner = null;
      state.message = 'FULL-TIME';
    }
  }
  if (state.phase === PHASE_GOAL) {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      // The team that conceded kicks off again.
      const conceding = state.goalScorer === TEAM_RED ? TEAM_BLUE : TEAM_RED;
      resetKickoff(state, conceding);
    }
  }

  for (const p of state.players) {
    const m = moves.get(p) || { vx: 0, vy: 0, sprint: false };
    p.vx = m.vx;
    p.vy = m.vy;
    p.sprinting = !!m.sprint;
  }
  stepPlayers(state, dt);
  stepBall(state, dt);
  stepPickups(state);

  // Ball trail for the renderer's motion smear.
  state.trail.push({ x: state.ball.x, y: state.ball.y });
  if (state.trail.length > 14) state.trail.shift();
  stepParticles(state, dt);
}

/** Shoot the ball from its owner toward a point. */
export function shootBall(state, from, tx, ty, power = 560, countShot = true) {
  const b = state.ball;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * power;
  b.vy = (dy / d) * power;
  state.owner = null;
  state.ownerGrace = 0.35;
  state.lastTouch = from.team;
  if (countShot) state.shots[from.team === TEAM_RED ? 'red' : 'blue'] += 1;
}

/** Pass the ball from its owner toward a teammate's expected position. */
export function passBall(state, from, mate) {
  const b = state.ball;
  const lead = 0.35;
  const tx = mate.x + mate.vx * lead;
  const ty = mate.y + mate.vy * lead;
  const d = Math.max(60, dist(b.x, b.y, tx, ty));
  const power = clamp(d * 2.4, 260, 520);
  state.passTarget = mate; // the receiver runs to meet the ball
  shootBall(state, from, tx, ty, power, false); // a pass is not a shot
  state.ownerGrace = 0.15; // short: the receiver may take it at once
}
