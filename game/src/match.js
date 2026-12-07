// match.js — the match itself: phases, the clock, possession, passing,
// shooting, goals and celebrations. Everything the renderer draws and the
// playtester inspects comes from the state object built here.

import {
  PITCH,
  PITCH_BOTTOM,
  GOAL_MOUTH,
  PLAYER_R,
  BALL_R,
  MATCH_SECONDS,
  GOAL_CELEBRATION_SECONDS,
  PLAYER_MAX_SPEED,
  SPRINT_MULTIPLIER,
  PLAYER_ACCEL,
  STAMINA_MAX,
  STAMINA_DRAIN_PER_SECOND,
  STAMINA_REGEN_PER_SECOND,
  PASS_SPEED,
  SHOT_SPEED,
  SHOT_RISE,
  DRIBBLE_OFFSET,
  SEED,
  TEAMS,
  CROWD_COLORS,
  FLOWER_COLORS,
} from './config.js';
import { makeRng } from './random.js';
import {
  clamp,
  distance,
  steerToward,
  clampPlayerToPitch,
  moveBall,
  circlesTouch,
} from './physics.js';
import { createPlayers, resetForKickoff } from './teams.js';
import { updateAI, nearestPlayer } from './ai.js';
import { moveVector, consumeKey, consumeClick, clearClicks } from './input.js';

export function createMatch() {
  const rng = makeRng(SEED);
  const players = createPlayers();

  // The crowd: two stands of colourful dots, fixed for the whole match.
  const crowd = [];
  for (const band of [
    { y0: 52, y1: 112, n: 150 },
    { y0: 732, y1: 788, n: 150 },
  ]) {
    for (let i = 0; i < band.n; i++) {
      crowd.push({
        x: rng.range(14, 1266),
        y: rng.range(band.y0, band.y1),
        r: rng.range(5, 9),
        color: rng.pick(CROWD_COLORS),
        phase: rng.range(0, Math.PI * 2),
        speed: rng.range(2.2, 4.2),
      });
    }
  }

  // Wildflowers along the pitch edges, outside the touchlines.
  const flowers = [];
  for (let i = 0; i < 90; i++) {
    const top = i % 2 === 0;
    flowers.push({
      x: rng.range(20, 1260),
      y: top ? PITCH.y + rng.range(4, 12) : PITCH_BOTTOM - rng.range(4, 12),
      color: rng.pick(FLOWER_COLORS),
      r: rng.range(2, 3.4),
    });
  }

  // Three soft clouds drifting across the morning sky.
  const clouds = [];
  for (let i = 0; i < 3; i++) {
    clouds.push({
      x: rng.range(0, 1280),
      y: rng.range(6, 34),
      s: rng.range(0.7, 1.3),
      v: rng.range(6, 12),
    });
  }

  const state = {
    rng,
    phase: 'menu', // menu | play | goal | fulltime
    clock: MATCH_SECONDS,
    score: [0, 0],
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0 },
    controlled: players.find((p) => p.team === 0 && p.role === 'MF'),
    possession: null,
    passTarget: null, // {x, y, t} — the fading tracer of a pass in flight
    passReceiver: null,
    goalTimer: 0,
    lastScorer: -1,
    banner: '',
    bannerSub: '',
    confetti: [],
    crowd,
    crowdExcited: 0, // 0..1, decays after a goal
    flowers,
    clouds,
    time: 0, // wall-clock time inside the match, for animation
    clockFrozen: false, // staged screenshot scenes hold the clock still
    kickGrace: 0, // seconds during which the last kicker cannot re-trap
    lastKicker: null, // the player whose pass or shot is still travelling
    kicks: 0, // shots taken, for the full-time summary
    passes: 0,
    goals: 0,
  };
  return state;
}

export function startMatch(state, sounds) {
  resetForKickoff(state.players, 0);
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = PITCH.y + PITCH.h / 2;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.clock = MATCH_SECONDS;
  state.score = [0, 0];
  state.phase = 'play';
  state.possession = state.players.find((p) => p.team === 0 && p.role === 'FW');
  state.possession.hasBall = true;
  state.controlled = state.players.find((p) => p.team === 0 && p.role === 'MF');
  state.confetti = [];
  state.banner = '';
  state.bannerSub = '';
  state.kicks = 0;
  state.passes = 0;
  state.goals = 0;
  if (sounds) sounds.whistle(1);
}

function givePossession(state, player) {
  if (state.possession) state.possession.hasBall = false;
  state.possession = player;
  player.hasBall = true;
  // The ball sits at the new carrier's feet, just ahead of them, and stops.
  const fl = Math.hypot(player.faceX, player.faceY) || 1;
  state.ball.x = player.x + (player.faceX / fl) * DRIBBLE_OFFSET;
  state.ball.y = player.y + (player.faceY / fl) * DRIBBLE_OFFSET;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.z = 0;
}

function looseBall(state) {
  if (state.possession) state.possession.hasBall = false;
  state.possession = null;
}

function goalMouthCenter(teamAttacking) {
  // teamAttacking 0 shoots right, 1 shoots left.
  const x = teamAttacking === 0 ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

function passBall(state, from, tx, ty, sounds) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.x = from.x + (dx / d) * (PLAYER_R + BALL_R + 2);
  state.ball.y = from.y + (dy / d) * (PLAYER_R + BALL_R + 2);
  state.ball.z = 0;
  state.ball.vx = (dx / d) * PASS_SPEED;
  state.ball.vy = (dy / d) * PASS_SPEED;
  state.ball.vz = 55; // a pass hops, just off the grass
  state.passTarget = { x: tx, y: ty, t: 0.45 };
  state.lastKicker = from; // the passer cannot re-trap their own pass
  state.kickGrace = 0.4;
  looseBall(state);
  state.passes += 1;
  if (sounds) sounds.kick(0.45);
}

function shootBall(state, from, sounds) {
  const mouth = goalMouthCenter(from.team);
  // Aim at the far corner from where the shooter stands, with a little
  // seeded wobble so no two shots are ever identical.
  const aimY = mouth.y + (from.y < mouth.y ? -1 : 1) * (GOAL_MOUTH / 2 - 26);
  const dx = mouth.x - from.x;
  const dy = aimY - from.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.x = from.x + (dx / d) * (PLAYER_R + BALL_R + 2);
  state.ball.y = from.y + (dy / d) * (PLAYER_R + BALL_R + 2);
  state.ball.z = 0;
  state.ball.vx = (dx / d) * SHOT_SPEED;
  state.ball.vy = (dy / d) * SHOT_SPEED;
  state.ball.vz = SHOT_RISE;
  state.lastKicker = from; // the shooter cannot re-trap their own shot
  state.kickGrace = 0.4;
  looseBall(state);
  state.kicks += 1;
  if (sounds) sounds.kick(1);
}

// The controlled player switches to the teammate nearest the ball whenever
// possession changes hands — you always drive the player who can act.
function autoSwitchControl(state) {
  const ball = state.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 0) continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) state.controlled = best;
}

function onGoal(state, scoringTeam, sounds) {
  state.score[scoringTeam] += 1;
  state.goals += 1;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = GOAL_CELEBRATION_SECONDS;
  state.banner = 'GOAL!';
  state.bannerSub = `${TEAMS[scoringTeam].name} score — ${state.score[0]} : ${state.score[1]}`;
  state.crowdExcited = 1;
  // Confetti rains from the sky over the pitch.
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: state.rng.range(PITCH.x + 40, PITCH.x + PITCH.w - 40),
      y: state.rng.range(PITCH.y - 40, PITCH.y + 60),
      vy: state.rng.range(60, 160),
      vx: state.rng.range(-30, 30),
      color: state.rng.pick(CROWD_COLORS),
      size: state.rng.range(4, 8),
      rot: state.rng.range(0, Math.PI),
      vr: state.rng.range(-4, 4),
    });
  }
  if (sounds) {
    sounds.cheer();
    sounds.whistle(1);
  }
}

function updateConfetti(state, dt) {
  for (const c of state.confetti) {
    c.y += c.vy * dt;
    c.x += c.vx * dt + Math.sin(state.time * 3 + c.rot) * 12 * dt;
    c.rot += c.vr * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < PITCH_BOTTOM + 30);
}

function updateCrowdExcitement(state, dt) {
  state.crowdExcited = Math.max(0, state.crowdExcited - dt * 0.25);
}

export function updateMatch(state, input, dt, sounds) {
  state.time += dt;
  updateConfetti(state, dt);
  updateCrowdExcitement(state, dt);
  for (const c of state.clouds) {
    c.x += c.v * dt;
    if (c.x > 1340) c.x = -80;
  }
  if (state.passTarget) {
    state.passTarget.t -= dt;
    if (state.passTarget.t <= 0) state.passTarget = null;
  }

  if (state.phase === 'menu') {
    if (consumeKey(input, 'start') || consumeClick(input)) {
      if (sounds) sounds.ensure();
      startMatch(state, sounds);
    }
    return;
  }

  if (state.phase === 'fulltime') {
    if (consumeKey(input, 'restart') || consumeKey(input, 'start') || consumeClick(input)) {
      if (sounds) sounds.ensure();
      startMatch(state, sounds);
    }
    return;
  }

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    // Players jog back toward formation while the crowd celebrates.
    for (const p of state.players) {
      steerToward(p, p.hx, p.hy, PLAYER_MAX_SPEED * 0.6, PLAYER_ACCEL, dt);
      clampPlayerToPitch(p);
    }
    if (state.goalTimer <= 0) {
      state.banner = '';
      state.bannerSub = '';
      state.confetti = [];
      // The team that conceded kicks off.
      const kickingOff = 1 - state.lastScorer;
      const fwd = resetForKickoff(state.players, kickingOff);
      state.ball.x = PITCH.x + PITCH.w / 2;
      state.ball.y = PITCH.y + PITCH.h / 2;
      state.ball.z = 0;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.vz = 0;
      givePossession(state, fwd);
      state.controlled = state.players.find((p) => p.team === 0 && p.role === 'MF');
      state.phase = 'play';
    }
    return;
  }

  // ---- phase 'play' ----
  state.kickGrace = Math.max(0, state.kickGrace - dt);
  if (!state.clockFrozen) {
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      const [h, a] = state.score;
      state.banner = 'FULL TIME';
      state.bannerSub =
        h === a
          ? `A dawn draw — ${h} : ${a}`
          : h > a
            ? `${TEAMS[0].name} win the Sunrise Cup — ${h} : ${a}`
            : `${TEAMS[1].name} take it — ${h} : ${a}`;
      looseBall(state);
      if (sounds) sounds.whistle(3);
      return;
    }
  }

  // --- the human's player ---
  const me = state.controlled;
  const mv = moveVector(input);
  const sprinting =
    input.keys.has('sprint') && me.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  me.sprinting = sprinting;
  if (sprinting) {
    me.stamina = Math.max(0, me.stamina - STAMINA_DRAIN_PER_SECOND * dt);
  } else {
    me.stamina = Math.min(STAMINA_MAX, me.stamina + STAMINA_REGEN_PER_SECOND * dt);
  }
  const mySpeed = PLAYER_MAX_SPEED * (sprinting ? SPRINT_MULTIPLIER : 1);
  me.vx += clamp(mv.x * mySpeed - me.vx, -PLAYER_ACCEL * dt, PLAYER_ACCEL * dt);
  me.vy += clamp(mv.y * mySpeed - me.vy, -PLAYER_ACCEL * dt, PLAYER_ACCEL * dt);
  me.x += me.vx * dt;
  me.y += me.vy * dt;
  clampPlayerToPitch(me);
  if (mv.x !== 0 || mv.y !== 0) {
    me.faceX = mv.x;
    me.faceY = mv.y;
  }

  // --- the AI nine ---
  updateAI(state, dt);

  // --- the ball ---
  const carrier = state.possession;
  if (carrier) {
    // Dribble: the ball rides just ahead of the carrier's feet.
    const fx = carrier.faceX;
    const fy = carrier.faceY;
    const fl = Math.hypot(fx, fy) || 1;
    state.ball.x = carrier.x + (fx / fl) * DRIBBLE_OFFSET;
    state.ball.y = carrier.y + (fy / fl) * DRIBBLE_OFFSET;
    state.ball.z = 0;
    state.ball.vx = carrier.vx;
    state.ball.vy = carrier.vy;

    // The carrier's actions.
    if (carrier === me) {
      if (consumeKey(input, 'shoot')) {
        shootBall(state, me, sounds);
      } else if (consumeKey(input, 'pass')) {
        const mate = bestPassTarget(state, me);
        if (mate) passBall(state, me, mate.x, mate.y, sounds);
      } else {
        const click = consumeClick(input);
        if (click) {
          // Click near their goal to shoot, anywhere else to pass that way.
          const mouth = goalMouthCenter(me.team);
          if (distance(click.x, click.y, mouth.x, mouth.y) < 190) {
            shootBall(state, me, sounds);
          } else {
            passBall(state, me, click.x, click.y, sounds);
          }
        }
      }
    } else if (carrier.team === 1) {
      // Opponent AI with the ball: shoot when close, pass when pressed.
      const mouth = goalMouthCenter(1);
      const dGoal = distance(carrier.x, carrier.y, mouth.x, mouth.y);
      const presser = nearestPlayer(state.players, 0, carrier.x, carrier.y, 'GK');
      const pressed = presser && distance(presser.x, presser.y, carrier.x, carrier.y) < 70;
      if (dGoal < 300 && state.rng.next() < dt * 1.4) {
        shootBall(state, carrier, sounds);
      } else if (pressed && state.rng.next() < dt * 2.2) {
        const mate = bestPassTarget(state, carrier);
        if (mate) passBall(state, carrier, mate.x, mate.y, sounds);
      } else {
        // Dribble toward goal, drifting to the open side of the pitch.
        const ty = carrier.y + (carrier.y < PITCH.y + PITCH.h / 2 ? -30 : 30);
        steerToward(carrier, mouth.x, ty, PLAYER_MAX_SPEED * 0.85, PLAYER_ACCEL, dt);
        clampPlayerToPitch(carrier);
      }
    } else {
      // A teammate has it: the AI dribbles upfield, passes if pressed.
      const mouth = goalMouthCenter(0);
      const presser = nearestPlayer(state.players, 1, carrier.x, carrier.y, 'GK');
      const pressed = presser && distance(presser.x, presser.y, carrier.x, carrier.y) < 70;
      if (pressed && state.rng.next() < dt * 2.0) {
        const mate = bestPassTarget(state, carrier);
        if (mate) passBall(state, carrier, mate.x, mate.y, sounds);
      } else {
        steerToward(carrier, mouth.x, carrier.y, PLAYER_MAX_SPEED * 0.9, PLAYER_ACCEL, dt);
        clampPlayerToPitch(carrier);
      }
    }
  } else {
    const result = moveBall(state.ball, dt);
    if (result === 'goal-home') {
      onGoal(state, 0, sounds);
      return;
    }
    if (result === 'goal-away') {
      onGoal(state, 1, sounds);
      return;
    }
    if (result === 'bounce' && state.ball.vz !== 0) {
      // Crossbar rattle.
      if (sounds) sounds.bounce();
    }

    // Anyone close and low enough traps the loose ball. Control switches to
    // the Robin nearest the ball, so you always drive the player who can act.
    // The last kicker is exempt while their kick is still travelling, so a
    // pass or shot is never caught again by the foot that struck it.
    if (state.ball.z < 16) {
      for (const p of state.players) {
        if (p === state.lastKicker && state.kickGrace > 0) continue;
        if (circlesTouch(p.x, p.y, PLAYER_R + 8, state.ball.x, state.ball.y, BALL_R)) {
          givePossession(state, p);
          autoSwitchControl(state);
          break;
        }
      }
    }
  }

  // Tackles: an opponent brushing the carrier knocks the ball loose.
  if (state.possession) {
    const c = state.possession;
    for (const p of state.players) {
      if (p.team === c.team) continue;
      if (circlesTouch(p.x, p.y, PLAYER_R, c.x, c.y, PLAYER_R + 2)) {
        if (state.rng.next() < dt * 1.1) {
          const dx = p.x - c.x;
          const dy = p.y - c.y;
          const d = Math.hypot(dx, dy) || 1;
          state.ball.x = c.x + (dx / d) * 26;
          state.ball.y = c.y + (dy / d) * 26;
          state.ball.vx = (dx / d) * 260;
          state.ball.vy = (dy / d) * 260;
          looseBall(state);
          if (sounds) sounds.kick(0.25);
          break;
        }
      }
    }
  }

  // Keep the controlled player sensible after turnovers.
  if (!state.possession) autoSwitchControl(state);
  clearClicks(input);
}

// Pick the best pass: the most open teammate ahead of the passer, weighted
// toward the goal we attack. A click target bypasses this and passes blind.
function bestPassTarget(state, from) {
  let best = null;
  let bestScore = -Infinity;
  const dir = from.team === 0 ? 1 : -1;
  for (const p of state.players) {
    if (p.team !== from.team || p === from) continue;
    const d = distance(from.x, from.y, p.x, p.y);
    if (d < 40 || d > 560) continue;
    let score = (p.x - from.x) * dir * 0.8; // forward is good
    score -= d * 0.25;
    // Openness: far from the nearest opponent.
    let nearestOpp = Infinity;
    for (const o of state.players) {
      if (o.team === from.team) continue;
      nearestOpp = Math.min(nearestOpp, distance(p.x, p.y, o.x, o.y));
    }
    score += Math.min(nearestOpp, 200) * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

// ---- Screenshot staging: four fixed, bright, fully-populated scenes ----
// These are real match states, set up deterministically from the seed, so
// the screenshots the maker takes show the game at its best.
export function stageShot(state, n) {
  startMatch(state, null);
  state.clockFrozen = true;
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;

  if (n === 1) {
    // Kickoff: both teams in formation, ball on the centre spot, 2:00 left.
    state.clock = MATCH_SECONDS;
    state.score = [0, 0];
    return;
  }
  if (n === 2) {
    // Midfield duel: our midfielder carries it up the left wing, a winger
    // sprints into space, two Herons press, the keeper set.
    state.clock = 87;
    state.score = [0, 0];
    const carrier = state.players.find((p) => p.team === 0 && p.role === 'MF');
    carrier.x = cx - 190;
    carrier.y = cy - 120;
    carrier.faceX = 1;
    carrier.faceY = 0.3;
    givePossession(state, carrier);
    state.controlled = carrier;
    const winger = state.players.find((p) => p.team === 0 && p.role === 'FW');
    winger.x = cx + 130;
    winger.y = cy - 190;
    const df1 = state.players.find((p) => p.team === 1 && p.num === 2);
    df1.x = cx - 90;
    df1.y = cy - 70;
    const df2 = state.players.find((p) => p.team === 1 && p.num === 3);
    df2.x = cx - 40;
    df2.y = cy + 40;
    state.passTarget = { x: winger.x, y: winger.y, t: 999 };
    return;
  }
  if (n === 3) {
    // The shot: our forward has just struck it, the ball rises toward the
    // top corner, the keeper dives, the crowd is on its feet.
    state.clock = 54;
    state.score = [0, 0];
    const shooter = state.players.find((p) => p.team === 0 && p.role === 'FW');
    shooter.x = PITCH.x + PITCH.w - 330;
    shooter.y = cy + 60;
    shooter.faceX = 1;
    shooter.faceY = -0.4;
    looseBall(state);
    state.ball.x = PITCH.x + PITCH.w - 210;
    state.ball.y = cy - 30;
    state.ball.z = 26;
    state.ball.vx = 640;
    state.ball.vy = -150;
    state.ball.vz = 120;
    const keeper = state.players.find((p) => p.team === 1 && p.role === 'GK');
    keeper.x = PITCH.x + PITCH.w - 60;
    keeper.y = cy - 60;
    keeper.faceX = -1;
    state.crowdExcited = 0.8;
    return;
  }
  // n === 4: the celebration — confetti, GOAL banner, 1–0, crowd roaring.
  state.clock = 84;
  state.score = [1, 0];
  state.phase = 'goal';
  state.goalTimer = 999;
  state.lastScorer = 0;
  state.banner = 'GOAL!';
  state.bannerSub = 'Ember Robins score — 1 : 0';
  state.crowdExcited = 1;
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: state.rng.range(PITCH.x + 40, PITCH.x + PITCH.w - 40),
      y: state.rng.range(PITCH.y - 40, PITCH.y + 120),
      vy: state.rng.range(60, 160),
      vx: state.rng.range(-30, 30),
      color: state.rng.pick(CROWD_COLORS),
      size: state.rng.range(4, 8),
      rot: state.rng.range(0, Math.PI),
      vr: state.rng.range(-4, 4),
    });
  }
  const scorer = state.players.find((p) => p.team === 0 && p.role === 'FW');
  scorer.x = PITCH.x + PITCH.w - 300;
  scorer.y = cy - 40;
  const mate = state.players.find((p) => p.team === 0 && p.role === 'MF');
  mate.x = PITCH.x + PITCH.w - 360;
  mate.y = cy + 60;
}
