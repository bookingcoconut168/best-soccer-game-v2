// physics.js — pure movement helpers: no game state lives here, only numbers.
// The ball flies in x/y with a height z (shots rise, then gravity pulls them
// back down); players are circles that accelerate toward a target velocity.

import { PITCH, PITCH_BOTTOM, GOAL_MOUTH, GOAL_DEPTH, CROSSBAR_Z, BALL_FRICTION, BALL_STOP_SPEED } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Move a point toward a target at up to `speed`, with acceleration smoothing.
// Returns nothing; mutates the body {x, y, vx, vy}.
export function steerToward(body, tx, ty, speed, accel, dt) {
  const dx = tx - body.x;
  const dy = ty - body.y;
  const d = Math.hypot(dx, dy);
  let wantVx = 0;
  let wantVy = 0;
  if (d > 4) {
    const s = Math.min(speed, (d / 0.25) * 0.5 + speed * 0.25);
    wantVx = (dx / d) * s;
    wantVy = (dy / d) * s;
  }
  body.vx += clamp(wantVx - body.vx, -accel * dt, accel * dt);
  body.vy += clamp(wantVy - body.vy, -accel * dt, accel * dt);
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

// Keep a player inside the pitch (goalkeepers stay near their own goal).
export function clampPlayerToPitch(p) {
  p.x = clamp(p.x, PITCH.x + 14, PITCH.x + PITCH.w - 14);
  p.y = clamp(p.y, PITCH.y + 14, PITCH_BOTTOM - 14);
}

// Advance the ball one step. Returns 'goal-home' | 'goal-away' | 'bounce' | null.
// The ball bounces off the touchlines and the goal-line outside the mouth;
// inside the mouth, under the crossbar, it is a goal.
export function moveBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 520 * dt; // gravity on the rising ball
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < BALL_STOP_SPEED) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const cy = PITCH.y + PITCH.h / 2;
  const mouthTop = cy - GOAL_MOUTH / 2;
  const mouthBottom = cy + GOAL_MOUTH / 2;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;

  // Touchlines (top and bottom of the pitch): always a bounce.
  if (ball.y < PITCH.y + 9) {
    ball.y = PITCH.y + 9;
    ball.vy = Math.abs(ball.vy) * 0.7;
  } else if (ball.y > PITCH_BOTTOM - 9) {
    ball.y = PITCH_BOTTOM - 9;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }

  // Goal lines (left and right ends).
  if (ball.x < PITCH.x + 9) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'goal-away';
    if (inMouth && ball.z >= CROSSBAR_Z) {
      // Over the bar: the crossbar knocks it back down into play.
      ball.x = PITCH.x + 9;
      ball.vx = Math.abs(ball.vx) * 0.45;
      ball.vz = -Math.abs(ball.vz) * 0.4;
      return 'bounce';
    }
    ball.x = PITCH.x + 9;
    ball.vx = Math.abs(ball.vx) * 0.7;
  } else if (ball.x > PITCH.x + PITCH.w - 9) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'goal-home';
    if (inMouth && ball.z >= CROSSBAR_Z) {
      ball.x = PITCH.x + PITCH.w - 9;
      ball.vx = -Math.abs(ball.vx) * 0.45;
      ball.vz = -Math.abs(ball.vz) * 0.4;
      return 'bounce';
    }
    ball.x = PITCH.x + PITCH.w - 9;
    ball.vx = -Math.abs(ball.vx) * 0.7;
  }
  return null;
}

// Are two circles overlapping? Used for tackles and keeper saves.
export function circlesTouch(ax, ay, ar, bx, by, br) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy < (ar + br) * (ar + br);
}

// Push two overlapping players apart so they never stack on one spot.
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
  }
}

export { GOAL_DEPTH };
