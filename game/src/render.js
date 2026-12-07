// render.js — everything the eye sees, drawn on one canvas: morning sky,
// two stands full of people, a striped meadow pitch with white markings,
// two goals with nets, readable kits, a ball that reads at speed, and the
// scoreboard. All colours are bright on purpose: every frame is a daylight
// frame, with players in it.

import {
  VIEW_W,
  VIEW_H,
  SKY_H,
  STAND_H,
  PITCH,
  PITCH_BOTTOM,
  GOAL_MOUTH,
  GOAL_DEPTH,
  PLAYER_R,
  BALL_R,
  TEAMS,
} from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawGame(ctx, state) {
  const now = state.time;
  drawSky(ctx, state, now);
  drawStands(ctx, state, now, true);
  drawPitch(ctx, state);
  drawGoals(ctx);
  drawPassTracer(ctx, state);
  drawPlayers(ctx, state, now);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawStands(ctx, state, now, false);
  drawScoreboard(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
}

function drawSky(ctx, state, now) {
  const g = ctx.createLinearGradient(0, 0, 0, SKY_H + 10);
  g.addColorStop(0, '#7ec8f7');
  g.addColorStop(1, '#ffe9a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, SKY_H + 10);

  // The low morning sun, top left, with soft rays.
  const sx = 92;
  const sy = 26;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 46);
  glow.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
  glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 50, sy - 50, 100, 100);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(sx, sy, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 176, 0.8)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + now * 0.05;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 22, sy + Math.sin(a) * 22);
    ctx.lineTo(sx + Math.cos(a) * 30, sy + Math.sin(a) * 30);
    ctx.stroke();
  }

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (const c of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 34 * c.s, 10 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 22 * c.s, c.y + 3, 24 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 24 * c.s, c.y + 4, 20 * c.s, 7 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStands(ctx, state, now, top) {
  const y0 = top ? SKY_H : PITCH_BOTTOM;
  const y1 = top ? SKY_H + STAND_H : VIEW_H;
  // Dark green stand behind the crowd, so no page background shows through.
  ctx.fillStyle = '#12351d';
  ctx.fillRect(0, y0, VIEW_W, y1 - y0);
  // Wooden fence bands above and below the crowd.
  ctx.fillStyle = '#b07a45';
  ctx.fillRect(0, y0, VIEW_W, 6);
  ctx.fillRect(0, y1 - 6, VIEW_W, 6);
  ctx.fillStyle = '#8a5a2b';
  for (let x = 0; x < VIEW_W; x += 46) {
    ctx.fillRect(x, y0, 5, 6);
    ctx.fillRect(x, y1 - 6, 5, 6);
  }
  // The crowd: rows of colourful dots, bobbing; on a goal they leap.
  const excited = state.crowdExcited;
  for (const person of state.crowd) {
    const inTop = person.y < PITCH.y;
    if (inTop !== top) continue;
    const bob = Math.sin(now * person.speed + person.phase) * 1.6;
    const leap = excited * Math.abs(Math.sin(now * 6 + person.phase)) * 7;
    ctx.fillStyle = person.color;
    ctx.beginPath();
    ctx.arc(person.x, person.y + bob - leap, person.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx, state) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes: alternating bright meadow greens.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#58c24a' : '#4db342';
    ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
  }
  // Wildflower border just inside the touchlines.
  for (const f of state.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // White markings.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  const cy = y + h / 2;
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 3);
  ctx.lineTo(x + w / 2, y + h - 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? x + 3 : x + w - 133,
      cy - 118,
      130,
      236,
    );
    ctx.strokeRect(
      side === 0 ? x + 3 : x + w - 63,
      cy - 62,
      60,
      124,
    );
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 96, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [y + 3, y + h - 3]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const top = cy - GOAL_MOUTH / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    // Net: pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(
      side === 0 ? gx - GOAL_DEPTH : gx,
      top,
      GOAL_DEPTH,
      GOAL_MOUTH,
    );
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * ((i * GOAL_DEPTH) / 4), top);
      ctx.lineTo(gx + dir * ((i * GOAL_DEPTH) / 4), top + GOAL_MOUTH);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(side === 0 ? gx - GOAL_DEPTH : gx, top + (i * GOAL_MOUTH) / 6);
      ctx.lineTo(side === 0 ? gx : gx + GOAL_DEPTH, top + (i * GOAL_MOUTH) / 6);
      ctx.stroke();
    }
    // Posts and crossbar: thick white.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + dir * GOAL_DEPTH, top);
    ctx.lineTo(gx + dir * GOAL_DEPTH, top + GOAL_MOUTH);
    ctx.lineTo(gx, top + GOAL_MOUTH);
    ctx.stroke();
  }
}

function drawPassTracer(ctx, state) {
  if (!state.passTarget || !state.possession) return;
  const from = state.possession;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(state.passTarget.x, state.passTarget.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(state.passTarget.x, state.passTarget.y, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayers(ctx, state, now) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    const isControlled = p === state.controlled && state.phase === 'play';
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R * 0.9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Selection ring under the player you drive.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 7, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina arc above: full ring drains as you sprint.
      const frac = p.stamina / 100;
      ctx.strokeStyle = frac > 30 ? '#ffe066' : '#ff6b6b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
    // Body: kit colour with a white chest band, kit number on top.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.fillRect(p.x - PLAYER_R + 2, p.y - 4, PLAYER_R * 2 - 4, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y - PLAYER_R - 10);
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_R + 5), p.y + p.faceY * (PLAYER_R + 5));
    ctx.stroke();
    // The ball carrier gets a little bob while running.
    void now;
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Shadow stays on the grass; the ball itself rises with z.
  const shadowScale = Math.max(0.45, 1 - b.z / 220);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL_R * shadowScale + 2, 4 * shadowScale + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when it flies.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - b.z);
    ctx.lineTo(b.x - (b.vx / speed) * 26, b.y - b.z - (b.vy / speed) * 26);
    ctx.stroke();
  }
  const by = b.y - b.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches so the ball reads even at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawScoreboard(ctx, state) {
  const w = 460;
  const h = 44;
  const x = (VIEW_W - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(12, 32, 20, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('ROBINS', x + 62, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`${state.score[0]} : ${state.score[1]}`, x + w / 2, y + h / 2 + 1);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('HERONS', x + w - 62, y + h / 2);

  // The clock in its own gold pill, centred under the board in the stands.
  const pw = 96;
  const ph = 26;
  const px = x + w / 2 - pw / 2;
  const py = y + h + 8;
  ctx.fillStyle = '#ffe066';
  roundRect(ctx, px, py, pw, ph, 8);
  ctx.fill();
  ctx.fillStyle = '#3a2b00';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(formatClock(state.clock), px + pw / 2, py + ph / 2 + 1);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const cx = VIEW_W / 2;
  const cy = PITCH.y + PITCH.h / 2 - 40;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Big banner with a dark outline so it reads over any frame.
  ctx.font = 'bold 84px sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(12, 32, 20, 0.85)';
  ctx.strokeText(state.banner, cx, cy);
  ctx.fillStyle = '#ffe066';
  ctx.fillText(state.banner, cx, cy);
  if (state.bannerSub) {
    ctx.font = 'bold 26px sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(12, 32, 20, 0.85)';
    ctx.strokeText(state.bannerSub, cx, cy + 62);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.bannerSub, cx, cy + 62);
  }
}

function drawMenu(ctx, state) {
  // A soft veil over the pitch, then the title and how to play.
  ctx.fillStyle = 'rgba(10, 40, 24, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 96px sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(12, 32, 20, 0.9)';
  ctx.strokeText('SUNRISE CUP', VIEW_W / 2, 250);
  const grad = ctx.createLinearGradient(0, 200, 0, 300);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(1, '#ffb347');
  ctx.fillStyle = grad;
  ctx.fillText('SUNRISE CUP', VIEW_W / 2, 250);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Dawn Meadow Soccer  ·  5 v 5  ·  2-minute match', VIEW_W / 2, 320);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#e8ffe8';
  ctx.fillText('WASD / arrows — run     SPACE — shoot     X — pass', VIEW_W / 2, 400);
  ctx.fillText('SHIFT — sprint (watch the stamina ring)     Click — pass that way', VIEW_W / 2, 434);
  ctx.fillText('You drive the ringed Robin. Score more than the Herons before the clock ends.', VIEW_W / 2, 468);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffe066';
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 540);
  ctx.globalAlpha = 1;
  // Help line along the bottom stand.
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Robins attack right  ·  Herons attack left  ·  R restarts after full time', VIEW_W / 2, VIEW_H - 24);
  void state;
}
