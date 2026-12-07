// Senja Derby — deterministic screenshot scenes.
// One job: given a fresh match, drive it (autopilot only) to the exact
// moment a named shot wants, then hand back a state ready to render.

import { GOAL_HALF, PITCH } from './config.js';
import {
  PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, createMatch, resetKickoff, stepWorld,
} from './world.js';
import { decidePlayer } from './ai.js';

const STEP = 1 / 60;

/** Run the world forward with every player on AI. */
function autopilot(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const moves = new Map();
    for (const p of state.players) moves.set(p, decidePlayer(p, state, STEP));
    stepWorld(state, moves, STEP);
    if (state.phase === PHASE_FULLTIME) break;
  }
}

/** A crowded attacking moment: red pressing the blue goal. */
function playScene(state) {
  resetKickoff(state, state.kickoffTeam);
  autopilot(state, 7);
  if (state.phase !== PHASE_PLAY) resetKickoff(state, state.kickoffTeam);
  // Stage the attack: ball running at the right-hand goal, a red forward
  // on it, a second red runner up in support, blue defenders recovering.
  const b = state.ball;
  b.x = PITCH.x + PITCH.w * 0.78;
  b.y = PITCH.y + PITCH.h * 0.45;
  b.vx = 120;
  b.vy = 40;
  state.owner = null;
  const redFw = state.players.filter((p) => p.team.name === 'Merah Senja' && p.role === 'fw');
  const blueDf = state.players.filter((p) => p.team.name === 'Biru Ombak' && p.role === 'df');
  redFw[0].x = b.x - 70; redFw[0].y = b.y + 26;
  redFw[1].x = PITCH.x + PITCH.w * 0.62; redFw[1].y = PITCH.y + PITCH.h * 0.62;
  blueDf[0].x = b.x + 90; blueDf[0].y = b.y - 40;
  blueDf[1].x = PITCH.x + PITCH.w * 0.88; blueDf[1].y = PITCH.y + PITCH.h * 0.6;
  autopilot(state, 0.6);
  if (state.phase !== PHASE_PLAY) resetKickoff(state, state.kickoffTeam);
}

/** A goal in progress: a red forward finishes low into the far corner. */
function goalScene(state) {
  resetKickoff(state, state.kickoffTeam);
  const midY = PITCH.y + PITCH.h / 2;
  const red = state.players.find((p) => p.team.name === 'Merah Senja' && p.role === 'fw');
  red.x = PITCH.x + PITCH.w - 210;
  red.y = midY - 24;
  state.ball.x = red.x + 18;
  state.ball.y = red.y;
  state.owner = red;
  state.ownerGrace = 0;
  // Direct finish: the ball is already flying at the goal.
  const dx = PITCH.x + PITCH.w + 30 - state.ball.x;
  const dy = midY + GOAL_HALF - 20 - state.ball.y;
  const d = Math.hypot(dx, dy);
  state.ball.vx = (dx / d) * 640;
  state.ball.vy = (dy / d) * 640;
  state.owner = null;
  state.ownerGrace = 0.4;
  state.lastTouch = red.team;
  state.shots.red += 1;
  for (let i = 0; i < 240 && state.phase === PHASE_PLAY; i++) {
    const moves = new Map();
    for (const p of state.players) moves.set(p, decidePlayer(p, state, STEP));
    stepWorld(state, moves, STEP);
  }
  // Let the banner and confetti bloom for a beat.
  if (state.phase === PHASE_GOAL) autopilot(state, 0.9);
}

/** The final whistle: a finished match with a result on the board. */
function endScene(state) {
  resetKickoff(state, state.kickoffTeam);
  state.score.red = 2;
  state.score.blue = 1;
  state.shots.red = 3;
  state.shots.blue = 2;
  state.clock = 2.5;
  autopilot(state, 3.5);
  if (state.phase !== PHASE_FULLTIME) {
    state.clock = 0;
    state.phase = PHASE_FULLTIME;
    state.owner = null;
  }
}

/**
 * Build the state for one named shot. Supported: start, play, goal, end.
 * Returns the match state, already advanced to its moment.
 */
export function buildShotScene(name, seed = 1) {
  const state = createMatch(seed);
  if (name === 'start') {
    resetKickoff(state, state.kickoffTeam);
    state.phase = 'title';
    autopilot(state, 0.2);
    state.phase = 'title';
    return state;
  }
  if (name === 'play') { playScene(state); return state; }
  if (name === 'goal') { goalScene(state); return state; }
  if (name === 'end') { endScene(state); return state; }
  // Unknown name: a plain kickoff.
  resetKickoff(state, state.kickoffTeam);
  return state;
}
