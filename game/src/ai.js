// ai.js — how the nine players you do not control think. Three ideas:
// the nearest player chases a loose ball; teammates spread into space when
// we have it; opponents press the carrier, cut the lane, and fall back
// goal-side when they lose it. The keeper tracks the ball and dives at shots.

import {
  PITCH,
  PITCH_BOTTOM,
  GOAL_MOUTH,
  PLAYER_MAX_SPEED,
  PLAYER_ACCEL,
  TEAMMATE_SPEED,
  OPPONENT_SPEED,
  KEEPER_SPEED,
  PLAYER_R,
} from './config.js';
import { steerToward, clampPlayerToPitch, distance, circlesTouch } from './physics.js';

function goalXFor(team) {
  // The x of the goal the team defends.
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

function goalXAttacking(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

export function nearestPlayer(players, team, x, y, excludeRole) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    if (excludeRole && p.role === excludeRole) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Where a player should stand when its team has the ball: its formation spot
// shifted toward the ball, pushed forward for attackers, held back for the
// keeper. Teammates also drift into the open half away from the carrier.
function supportSpot(p, ball, carrier) {
  const dir = p.team === 0 ? 1 : -1;
  let tx = p.hx + (ball.x - p.hx) * 0.35 + dir * 60;
  let ty = p.hy + (ball.y - p.hy) * 0.4;
  if (p.role === 'FW') tx += dir * 90;
  if (p.role === 'DF') tx -= dir * 40;
  if (carrier && p !== carrier) {
    // Spread away from the carrier so a pass always has somewhere to go.
    const away = p.y < carrier.y ? -1 : 1;
    ty += away * 40;
  }
  return {
    x: Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, tx)),
    y: Math.max(PITCH.y + 20, Math.min(PITCH_BOTTOM - 20, ty)),
  };
}

export function updateAI(state, dt) {
  const { players, ball } = state;
  const carrier = state.possession;
  const ballLoose = !carrier;

  for (const p of players) {
    if (p === state.controlled) continue; // the human drives this one

    if (p.role === 'GK') {
      updateKeeper(state, p, dt);
      continue;
    }

    let tx;
    let ty;
    let speed = (p.team === 0 ? TEAMMATE_SPEED : OPPONENT_SPEED) * PLAYER_MAX_SPEED;

    if (ballLoose) {
      const chaser = nearestPlayer(players, p.team, ball.x, ball.y, 'GK');
      if (p === chaser) {
        tx = ball.x;
        ty = ball.y;
        speed = PLAYER_MAX_SPEED; // sprint to the loose ball
      } else {
        const spot = supportSpot(p, ball, null);
        tx = spot.x;
        ty = spot.y;
      }
    } else if (carrier.team === p.team) {
      // Our team has it: make a run, offer a lane.
      const spot = supportSpot(p, ball, carrier);
      tx = spot.x;
      ty = spot.y;
    } else {
      // They have it: press, cover, or drop goal-side.
      const presser = nearestPlayer(players, p.team, carrier.x, carrier.y, 'GK');
      if (p === presser) {
        // Press the carrier, aiming a step goal-side of them.
        const gx = goalXFor(p.team);
        tx = carrier.x + (gx - carrier.x) * 0.08;
        ty = carrier.y;
        speed = PLAYER_MAX_SPEED;
      } else {
        // Fall back between the ball and our goal, goal-side of the carrier.
        const gx = goalXFor(p.team);
        tx = p.hx + (ball.x - p.hx) * 0.55 + (gx - p.hx) * 0.12;
        ty = p.hy + (ball.y - p.hy) * 0.55;
      }
    }

    steerToward(p, tx, ty, speed, PLAYER_ACCEL, dt);
    clampPlayerToPitch(p);
    if (Math.hypot(p.vx, p.vy) > 20) {
      p.faceX = p.vx / Math.hypot(p.vx, p.vy);
      p.faceY = p.vy / Math.hypot(p.vx, p.vy);
    }
  }

  // Players never stack: push overlapping pairs apart.
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      if (circlesTouch(a.x, a.y, PLAYER_R, b.x, b.y, PLAYER_R)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const push = (PLAYER_R * 2 - d) / 2 + 0.5;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        clampPlayerToPitch(a);
        clampPlayerToPitch(b);
      }
    }
  }
}

function updateKeeper(state, keeper, dt) {
  const { ball } = state;
  const gx = goalXFor(keeper.team);
  const dir = keeper.team === 0 ? 1 : -1; // out of the goal mouth
  const cy = PITCH.y + PITCH.h / 2;
  const mouthTop = cy - GOAL_MOUTH / 2;
  const mouthBottom = cy + GOAL_MOUTH / 2;

  // Is a shot flying at my goal? Then dive across to meet it.
  const shotIncoming =
    Math.hypot(ball.vx, ball.vy) > 480 &&
    ((keeper.team === 0 && ball.vx < 0 && ball.x < PITCH.x + 420) ||
      (keeper.team === 1 && ball.vx > 0 && ball.x > PITCH.x + PITCH.w - 420));

  let tx = gx + dir * 34;
  let ty = cy + (ball.y - cy) * 0.42;
  let speed = KEEPER_SPEED * 0.7;
  if (shotIncoming) {
    // Dive: race the ball's y at the goal line.
    const t = Math.abs((gx - ball.x) / (ball.vx || 1));
    const meetY = ball.y + ball.vy * t;
    ty = Math.max(mouthTop - 10, Math.min(mouthBottom + 10, meetY));
    speed = KEEPER_SPEED;
  }
  ty = Math.max(mouthTop - 26, Math.min(mouthBottom + 26, ty));
  steerToward(keeper, tx, ty, speed, PLAYER_ACCEL * 1.4, dt);
  keeper.x = Math.max(PITCH.x + 12, Math.min(PITCH.x + PITCH.w - 12, keeper.x));
  keeper.y = Math.max(PITCH.y + 12, Math.min(PITCH_BOTTOM - 12, keeper.y));
  keeper.faceX = dir;
  keeper.faceY = 0;
}
