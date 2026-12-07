// main.js — bootstrap: build the match, run the fixed-step loop, and stage
// screenshot scenes. The game runs at a fixed 1/60 s step so a match plays
// the same way every time; rendering is decoupled from the step.
//
// Screenshot scenes: open the game with ?shot=1..4 and the match is staged
// into a fixed, bright, fully-populated state (kickoff, midfield duel, shot
// on goal, goal celebration) with the clock held still, so the maker's
// screenshots are real renders of the game's own code in a known good state.

import { VIEW_W, VIEW_H } from './config.js';
import { createMatch, startMatch, updateMatch, stageShot } from './match.js';
import { createInput } from './input.js';
import { SoundBank } from './audio.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = createInput(canvas);
const state = createMatch();

const params = new URLSearchParams(window.location.search);
// Staged scenes arrive two ways: ?shot=N in the URL, or window.__SHOT set
// by a test harness before this script runs (the render copy used for
// screenshots loads from a data: URL, which carries no query string).
const shotParam = params.get('shot') || (window.__SHOT ? String(window.__SHOT) : null);
const shotMode = shotParam !== null && ['1', '2', '3', '4'].includes(shotParam);
if (shotMode) {
  stageShot(state, Number(shotParam));
} else {
  // Plain load: show the menu over a live kickoff scene behind the veil.
  startMatch(state, null);
  state.phase = 'menu';
  state.clock = 120;
  state.score = [0, 0];
}

// A handle for playtests and for the maker: the live match, nothing secret.
window.__sunriseCup = {
  state,
  version: 'sunrise-cup-v2',
  phase: () => state.phase,
  score: () => [...state.score],
  clock: () => state.clock,
  ball: () => ({ x: state.ball.x, y: state.ball.y, z: state.ball.z }),
};

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;

  if (shotMode) {
    // Staged scenes do not simulate: the clock holds and the players hold
    // their places, while the sky, crowd and confetti keep animating.
    while (acc >= STEP) {
      state.time += STEP;
      for (const c of state.clouds) {
        c.x += c.v * STEP;
        if (c.x > 1340) c.x = -80;
      }
      for (const c of state.confetti) {
        c.y += c.vy * STEP;
        c.x += c.vx * STEP;
        c.rot += c.vr * STEP;
      }
      state.crowdExcited = Math.max(0, state.crowdExcited - STEP * 0.05);
      acc -= STEP;
    }
    drawGame(ctx, state);
    requestAnimationFrame(frame);
    return;
  }

  let steps = 0;
  while (acc >= STEP && steps < 5) {
    updateMatch(state, input, STEP, sounds);
    acc -= STEP;
    steps += 1;
  }
  if (steps === 5) acc = 0; // never spiral after a long pause
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
window.__ready = true;
