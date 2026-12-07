// Senja Derby — everything the eye sees.
// One job: draw the match (sunset stands, striped pitch, goals, players,
// ball, scoreboard) and the title / goal / full-time screens.

import {
  BALL_R, GOAL_DEPTH, GOAL_HALF, PITCH, PLAYER_R, TEAM_BLUE, TEAM_RED,
  VIEW_H, VIEW_W, clamp, clockText, makeRng,
} from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './world.js';

const MID_Y = PITCH.y + PITCH.h / 2;
const STAND_TOP = 18;
const STAND_BOTTOM = VIEW_H - 12;

// Crowd dots, fixed at load so the stands never shimmer between frames.
const CROWD = (() => {
  const rng = makeRng(20261207);
  const dots = [];
  for (let i = 0; i < 520; i++) {
    const top = rng() < 0.5;
    dots.push({
      x: 24 + rng() * (VIEW_W - 48),
      y: top ? STAND_TOP + rng() * 56 : STAND_BOTTOM - 56 + rng() * 56,
      c: ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f'][Math.floor(rng() * 5)],
      r: 2 + rng() * 2.2,
      bob: rng() * Math.PI * 2,
    });
  }
  return dots;
})();

function sky(ctx, excite) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#2b1a4e');
  g.addColorStop(0.42, '#c94b6d');
  g.addColorStop(0.62, '#f28c4a');
  g.addColorStop(1, '#3a1c4d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun over the far stand.
  const sun = ctx.createRadialGradient(640, 66, 6, 640, 66, 90);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 170, 90, 0.55)');
  sun.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(500, 0, 280, 180);
  void excite;
}

function stands(ctx, state) {
  ctx.fillStyle = '#241536';
  ctx.fillRect(0, STAND_TOP - 8, VIEW_W, 66);
  ctx.fillRect(0, STAND_BOTTOM - 58, VIEW_W, 66);
  const jump = state.crowdExcite * 5;
  for (const d of CROWD) {
    const bob = Math.sin(state.time * 6 + d.bob) * jump;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y + bob, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Banner along the far stand, left of the scoreboard so nothing overlaps.
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(70, STAND_TOP + 4, 320, 18);
  ctx.fillStyle = '#241536';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S E N J A   D E R B Y', 230, STAND_TOP + 13);
}

function pitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379145';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, MID_Y, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, MID_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      Math.min(x0, x0 + dir * 150), MID_Y - 130, 150, 260,
    );
    ctx.strokeRect(
      Math.min(x0, x0 + dir * 62), MID_Y - 78, 62, 156,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, MID_Y, 58, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function goals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(
      Math.min(x0, x0 + dir * GOAL_DEPTH), MID_Y - GOAL_HALF,
      GOAL_DEPTH, GOAL_HALF * 2,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = MID_Y - GOAL_HALF + (i * GOAL_HALF * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + dir * GOAL_DEPTH, y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, MID_Y - GOAL_HALF);
    ctx.lineTo(x0, MID_Y + GOAL_HALF);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, MID_Y - GOAL_HALF);
    ctx.lineTo(x0 + dir * GOAL_DEPTH, MID_Y - GOAL_HALF);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, MID_Y + GOAL_HALF);
    ctx.lineTo(x0 + dir * GOAL_DEPTH, MID_Y + GOAL_HALF);
    ctx.stroke();
  }
}

function player(ctx, p, controlled) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt.
  ctx.fillStyle = p.team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Controlled-player ring + stamina bar.
  if (controlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - w / 2, p.y - PLAYER_R - 14, w, 5);
    ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#ff7b72';
    ctx.fillRect(p.x - w / 2, p.y - PLAYER_R - 14, (w * p.stamina) / 100, 5);
  }
  // Goalkeeper gloves: a white band.
  if (p.role === 'gk') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R - 4, -0.6, 0.6);
    ctx.stroke();
  }
}

function ball(ctx, state) {
  const b = state.ball;
  // Motion trail.
  for (let i = 0; i < state.trail.length; i++) {
    const t = state.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${(i / state.trail.length) * 0.25})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * (0.4 + 0.6 * (i / state.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + BALL_R + 2, BALL_R, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3, b.y + 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function particles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function scoreboard(ctx, state) {
  const w = 340;
  const h = 46;
  const x = (VIEW_W - w) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(20,12,40,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = TEAM_RED.shirt;
  ctx.textAlign = 'right';
  ctx.fillText('MER', x + 82, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.score.red}  –  ${state.score.blue}`, x + w / 2, y + h / 2 + 1);
  ctx.fillStyle = TEAM_BLUE.shirt;
  ctx.textAlign = 'left';
  ctx.fillText('OMB', x + w - 82, y + h / 2);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(state.clock), x + w / 2, y + h + 14);
  // Shot counts, small, under the clock.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Tembakan  MER ${state.shots.red}  ·  OMB ${state.shots.blue}`, x + w / 2, y + h + 32);
}

function hintBar(ctx, text) {
  ctx.fillStyle = 'rgba(20,12,40,0.75)';
  ctx.beginPath();
  ctx.roundRect(20, VIEW_H - 34, 620, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, VIEW_H - 22);
}

function titleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(24,10,48,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('SENJA DERBY', VIEW_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('Sepak bola 5 lawan 5 di bawah langit senja', VIEW_W / 2, 320);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#e5484d';
  ctx.fillText('MERAH SENJA', VIEW_W / 2 - 130, 380);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('vs', VIEW_W / 2, 380);
  ctx.fillStyle = '#2f6fed';
  ctx.fillText('BIRU OMBAK', VIEW_W / 2 + 130, 380);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER atau klik untuk kickoff', VIEW_W / 2, 450);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / Panah bergerak  ·  Spasi tembak  ·  X operan  ·  Klik mouse tembak ke arah klik  ·  Shift sprint  ·  R restart', VIEW_W / 2, 500);
  ctx.fillText('Pertandingan 2 menit — gol terbanyak menang.', VIEW_W / 2, 528);
}

function goalBanner(ctx, state) {
  const pop = 1 + Math.sin(Math.min(1, (3 - state.goalTimer) * 4)) * 0.08;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(20,12,40,0.85)';
  ctx.beginPath();
  ctx.roundRect(-260, -58, 520, 116, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOOOL!', 0, -12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(
    `${state.goalScorer ? state.goalScorer.name : ''}  ·  ${state.score.red} – ${state.score.blue}`,
    0, 34,
  );
  ctx.restore();
}

function fulltimeScreen(ctx, state) {
  ctx.fillStyle = 'rgba(24,10,48,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', VIEW_W / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAM_RED.short}  ${state.score.red}  –  ${state.score.blue}  ${TEAM_BLUE.short}`, VIEW_W / 2, 320);
  let verdict = 'SERI — derby senja tanpa pemenang.';
  if (state.score.red > state.score.blue) verdict = 'MERAH SENJA memenangi derby!';
  if (state.score.blue > state.score.red) verdict = 'BIRU OMBAK memenangi derby!';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(verdict, VIEW_W / 2, 380);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`Tembakan: MER ${state.shots.red}  ·  OMB ${state.shots.blue}`, VIEW_W / 2, 424);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Tekan R untuk main lagi', VIEW_W / 2, 480);
  }
}

/** Draw one frame of the match. `controlled` is the human's player or null. */
export function drawMatch(ctx, state, controlled) {
  sky(ctx, state.crowdExcite);
  stands(ctx, state);
  pitch(ctx);
  goals(ctx);
  for (const p of state.players) player(ctx, p, p === controlled);
  ball(ctx, state);
  particles(ctx, state);
  scoreboard(ctx, state);
  if (state.phase === PHASE_TITLE) {
    titleScreen(ctx, state);
  } else if (state.phase === PHASE_GOAL) {
    goalBanner(ctx, state);
  } else if (state.phase === PHASE_FULLTIME) {
    fulltimeScreen(ctx, state);
  } else {
    hintBar(ctx, 'WASD/Panah gerak · Spasi tembak · X operan · Klik tembak ke arah klik · Shift sprint · R restart');
  }
  void clamp;
}
