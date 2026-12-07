// Senja Derby — team brains.
// One job: decide where each player runs and when the carrier shoots or
// passes. The human's controlled player is overridden by input.js.

import {
  GOAL_HALF, PITCH, PLAYER_R, TEAM_BLUE, TEAM_RED, clamp, dist,
} from './config.js';
import { ballOwnerTeam, nearestToBall, passBall, shootBall } from './world.js';

const BASE_SPEED = 175;
const SPRINT_SPEED = 245;

/** Where a player should stand when its team does not have the ball. */
function holdingSpot(player, state) {
  const b = state.ball;
  const attackDir = player.team.attacks;
  // The formation slides toward the ball: half the way to it.
  const pull = 0.42;
  let x = player.home.x + (b.x - player.home.x) * pull;
  let y = player.home.y + (b.y - player.home.y) * pull;
  if (player.role === 'df') {
    // Defenders stay goal-side of the ball.
    const goalX = attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w;
    x = attackDir === 1 ? Math.min(x, b.x + 40) : Math.max(x, b.x - 40);
    x = clamp(x, Math.min(goalX, b.x), Math.max(goalX, b.x));
  }
  if (player.role === 'fw') {
    // Forwards push up, ready for the break.
    x = clamp(x + attackDir * 70, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  }
  return { x, y };
}

/** Goalkeeper: hug the line, track the ball, rush a close ball. */
function keeperMove(player, state) {
  const b = state.ball;
  const ownGoalX = player.team === TEAM_RED
    ? PITCH.x + 14
    : PITCH.x + PITCH.w - 14;
  const midY = PITCH.y + PITCH.h / 2;
  const dBall = dist(player.x, player.y, b.x, b.y);
  let tx = ownGoalX;
  let ty = clamp(midY + (b.y - midY) * 0.8, midY - GOAL_HALF, midY + GOAL_HALF);
  let speed = 185;
  if (dBall < 150 && ballOwnerTeam(state) !== player.team) {
    // Rush out and smother a loose ball — never a fast shot (the keeper
    // stays on its line for those and trusts its positioning).
    const ballSpeed = Math.hypot(b.vx, b.vy);
    if (ballSpeed < 260) {
      tx = b.x;
      ty = b.y;
      speed = SPRINT_SPEED;
      return { tx, ty, speed, sprint: true };
    }
  }
  return { tx, ty, speed, sprint: false };
}

/** The carrier dribbles at the goal and shoots inside the box. */
function carrierMove(player, state, dt) {
  const goalX = player.team.attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const midY = PITCH.y + PITCH.h / 2;
  if (player.role === 'gk') {
    // A keeper with the ball distributes it at once instead of dribbling.
    return {
      tx: player.home.x + player.team.attacks * 120, ty: midY,
      speed: BASE_SPEED, sprint: false, shoot: false, pass: true,
    };
  }
  const goalDist = Math.abs(goalX - state.ball.x);
  const tx = goalX;
  const ty = midY + Math.sin(state.time * 1.7 + player.wobble) * 46;
  let shoot = false;
  let pass = false;
  if (goalDist < 340) {
    // In range: pick a corner and shoot.
    const corner = midY + (player.wobble > Math.PI ? -1 : 1) * (GOAL_HALF - 12);
    shoot = { x: goalX + player.team.attacks * 30, y: corner };
  } else if (goalDist < 420) {
    // On the edge of the box: dribble in and shoot, never lay it off here.
    pass = false;
  } else {
    // A defender breathing down the carrier's neck: lay it off.
    const nearestFoe = nearestToBall(state, player.team === TEAM_RED ? TEAM_BLUE : TEAM_RED);
    if (nearestFoe && dist(nearestFoe.x, nearestFoe.y, player.x, player.y) < 22) pass = true;
  }
  return { tx, ty, speed: 260, sprint: true, shoot, pass };
}

/** A teammate without the ball opens a passing lane up the pitch. */
function supportMove(player, state) {
  const attackDir = player.team.attacks;
  const b = state.ball;
  const spot = holdingSpot(player, state);
  // Drift wide and ahead of the ball so the carrier has an outlet.
  const tx = clamp(spot.x + attackDir * 90, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  const ty = clamp(spot.y + (player.index === 0 ? -70 : 70), PITCH.y + 30, PITCH.y + PITCH.h - 30);
  void b;
  return { tx, ty, speed: BASE_SPEED, sprint: false };
}

/** A defender without the ball: closest one presses, the rest mark space. */
function defendMove(player, state) {
  const b = state.ball;
  const chaser = nearestToBall(state, player.team);
  if (chaser === player) {
    // Press, but contain rather than tackle: stop a step off the carrier
    // and stay goal-side, so the carrier can beat the press with a dribble
    // or a pass instead of losing the ball on every touch.
    const d = dist(player.x, player.y, b.x, b.y);
    if (d < 38) {
      const ownGoalX = player.team.attacks === 1 ? PITCH.x : PITCH.x + PITCH.w;
      const gx = b.x + Math.sign(ownGoalX - b.x) * 38;
      const gy = clamp(b.y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      return { tx: gx, ty: gy, speed: BASE_SPEED, sprint: false };
    }
    return { tx: b.x, ty: b.y, speed: SPRINT_SPEED, sprint: true };
  }
  const spot = holdingSpot(player, state);
  return { tx: spot.x, ty: spot.y, speed: BASE_SPEED, sprint: false };
}

/** A loose ball: each team's nearest outfielder hunts it, the rest hold. */
function looseBallMove(player, state) {
  const b = state.ball;
  // Chase where the ball will be, not where it is, so passes get met.
  const ix = b.x + b.vx * 0.4;
  const iy = b.y + b.vy * 0.4;
  // A pass in flight belongs to its receiver: they run to meet it.
  if (state.passTarget === player) {
    return { tx: ix, ty: iy, speed: SPRINT_SPEED, sprint: true };
  }
  const chaser = nearestToBall(state, player.team);
  if (chaser === player) {
    return { tx: ix, ty: iy, speed: SPRINT_SPEED, sprint: true };
  }
  const spot = holdingSpot(player, state);
  return { tx: spot.x, ty: spot.y, speed: BASE_SPEED, sprint: false };
}

function steer(player, target, speed) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { vx: 0, vy: 0, sprint: false };
  const s = Math.min(speed, d * 6);
  return { vx: (dx / d) * s, vy: (dy / d) * s, sprint: speed > BASE_SPEED };
}

/**
 * Decide one player's move for this tick. Returns a velocity plus optional
 * `shoot` / `pass` orders the caller (main.js) executes.
 */
export function decidePlayer(player, state, dt) {
  const ownerTeam = ballOwnerTeam(state);
  let plan;
  // The carrier always plays like an attacker — even a goalkeeper who has
  // just claimed the ball must do something with it (see carrierMove).
  if (state.owner === player) plan = carrierMove(player, state, dt);
  else if (player.role === 'gk') plan = keeperMove(player, state);
  else if (!state.owner) plan = looseBallMove(player, state);
  else if (ownerTeam === player.team) plan = supportMove(player, state);
  else plan = defendMove(player, state);
  const move = steer(player, { x: plan.tx, y: plan.ty }, plan.speed);
  move.sprint = !!plan.sprint;
  if (plan.shoot) move.shoot = plan.shoot;
  if (plan.pass) move.pass = true;
  return move;
}

/** The best passing target for a carrier: the most open teammate upfield. */
export function pickPassTarget(state, from) {
  const attackDir = from.team.attacks;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== from.team || mate === from) continue;
    const forward = (mate.x - from.x) * attackDir;
    const open = Math.min(
      ...state.players
        .filter((p) => p.team !== from.team)
        .map((p) => dist(mate.x, mate.y, p.x, p.y)),
    );
    const score = forward * 1.6 + open * 1.4 + (mate.role === 'fw' ? 40 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

/** Run a carrier's shoot / pass orders. Called from main.js after the AI. */
export function runCarrierOrders(state, player, move) {
  if (state.owner !== player) return;
  if (move.shoot) {
    shootBall(state, player, move.shoot.x, move.shoot.y, 660);
  } else if (move.pass) {
    const mate = pickPassTarget(state, player);
    if (mate) passBall(state, player, mate);
  }
}
