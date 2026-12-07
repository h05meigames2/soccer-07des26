// Senja Derby — the match loop and the human's seat.
// One job: own the canvas, the frame loop and the phase machine; the world,
// the brains and the drawing live in their own files.

import { PITCH, TEAM_RED, VIEW_H, VIEW_W } from './config.js';
import {
  PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE,
  createMatch, passBall, resetKickoff, shootBall, stepWorld,
} from './world.js';
import { decidePlayer, pickPassTarget, runCarrierOrders } from './ai.js';
import { bindInput, clearInput, readInput } from './input.js';
import { cheerSound, kickSound, unlockAudio, whistleSound } from './audio.js';
import { drawMatch } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

// In shot mode the page renders one frozen, deterministic moment and stops.
let state;
let shotMode = false;
if (shotName) {
  shotMode = true;
  state = buildShotScene(shotName, seed);
  drawMatch(ctx, state, null);
  window.__shotReady = true;
} else {
  state = createMatch(seed);
  bindInput(canvas);
  startLoop();
}

let controlled = null; // the red player the human currently drives
let last = performance.now();
let prevPhase = state.phase;

function pickControlled() {
  if (state.phase !== PHASE_PLAY) return null;
  // Drive the red outfielder nearest the ball; the keeper stays AI.
  const outfield = state.players.filter((p) => p.team === TEAM_RED && p.role !== 'gk');
  let best = null;
  let bestD = Infinity;
  for (const p of outfield) {
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function humanMove(input, dt) {
  const p = controlled;
  if (!p) return { vx: 0, vy: 0, sprint: false };
  const speed = (input.sprint && p.stamina > 1 ? 245 : 175) * (0.7 + 0.3 * (p.stamina / 100));
  const vx = input.moveX * speed;
  const vy = input.moveY * speed;
  const move = { vx, vy, sprint: input.sprint && input.moving };
  if (state.owner === p) {
    if (input.shoot) {
      const goalX = PITCH.x + PITCH.w;
      const midY = PITCH.y + PITCH.h / 2;
      const corner = input.mouse.y < midY ? midY - 44 : midY + 44;
      move.shoot = { x: goalX + 30, y: corner };
    } else if (input.click) {
      move.shoot = { x: input.click.x, y: input.click.y };
    } else if (input.pass) {
      move.pass = true;
    }
  }
  return move;
}

function applyShotOrders(moves) {
  // The controlled carrier's orders fire here, once per frame.
  if (controlled && state.owner === controlled) {
    const move = moves.get(controlled);
    if (move && move.shoot) {
      shootBall(state, controlled, move.shoot.x, move.shoot.y, 600);
      kickSound();
    } else if (move && move.pass) {
      const mate = pickPassTarget(state, controlled);
      if (mate) {
        passBall(state, controlled, mate);
        kickSound();
      }
    }
  }
  // Every AI carrier's orders.
  for (const p of state.players) {
    if (p === controlled) continue;
    const move = moves.get(p);
    if (move) runCarrierOrders(state, p, move);
  }
}

function onPhaseChange() {
  if (state.phase === PHASE_PLAY && prevPhase === PHASE_TITLE) whistleSound(false);
  if (state.phase === PHASE_GOAL && prevPhase === PHASE_PLAY) cheerSound();
  if (state.phase === PHASE_FULLTIME && prevPhase !== PHASE_FULLTIME) whistleSound(true);
  prevPhase = state.phase;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = readInput();
  unlockAudio();

  if (input.restart) {
    state = createMatch(seed);
    controlled = null;
    prevPhase = state.phase;
    clearInput();
  }

  if (state.phase === PHASE_TITLE && (input.start || input.click)) {
    resetKickoff(state, TEAM_RED);
    whistleSound(false);
  }
  if (state.phase === PHASE_FULLTIME && input.restart) {
    state = createMatch(seed);
    resetKickoff(state, TEAM_RED);
  }

  if (state.phase === PHASE_PLAY || state.phase === PHASE_GOAL) {
    controlled = pickControlled();
    const moves = new Map();
    for (const p of state.players) {
      if (p === controlled) moves.set(p, humanMove(input, dt));
      else moves.set(p, decidePlayer(p, state, dt));
    }
    applyShotOrders(moves);
    stepWorld(state, moves, dt);
    onPhaseChange();
  } else {
    // Title / full-time: the world idles so the crowd still breathes.
    state.time += dt;
    onPhaseChange();
  }

  drawMatch(ctx, state, controlled);
  window.__shotReady = true;
  requestAnimationFrame(frame);
}

function startLoop() {
  window.__shotReady = false;
  requestAnimationFrame(frame);
}
