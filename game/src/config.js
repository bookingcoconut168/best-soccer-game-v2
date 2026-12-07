// config.js — every tunable number for Sunrise Cup lives here, in one place.
// A bright 5v5 dawn-meadow soccer game: golden morning light, coral Robins
// against teal Herons, a 2-minute match with stamina, passing and rising shots.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const SKY_H = 46;
export const STAND_H = 74;
export const PITCH = { x: 0, y: SKY_H + STAND_H, w: VIEW_W, h: VIEW_H - SKY_H - STAND_H * 2 };
export const PITCH_BOTTOM = PITCH.y + PITCH.h;

export const GOAL_MOUTH = 170; // height of the goal opening, in pixels
export const GOAL_DEPTH = 24; // how far the net sticks out past the line
export const CROSSBAR_Z = 48; // a shot must stay under this height to count

export const PLAYER_R = 16;
export const BALL_R = 9;

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 2.8;

export const PLAYER_MAX_SPEED = 238;
export const SPRINT_MULTIPLIER = 1.32;
export const PLAYER_ACCEL = 1500;
export const TEAMMATE_SPEED = 0.95;
export const OPPONENT_SPEED = 0.92;
export const KEEPER_SPEED = 265;

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN_PER_SECOND = 34;
export const STAMINA_REGEN_PER_SECOND = 20;

export const BALL_FRICTION = 0.92; // per second, exponential damping
export const BALL_STOP_SPEED = 12;
export const PASS_SPEED = 540;
export const SHOT_SPEED = 800;
export const SHOT_RISE = 210;
export const DRIBBLE_OFFSET = 20;

export const SEED = 20261208;

// The two teams. Original names, invented for this game.
export const TEAMS = [
  {
    key: 'robins',
    name: 'Ember Robins',
    short: 'ROBINS',
    kit: '#ff5a4e', // bright coral red
    trim: '#ffffff',
    sock: '#c22e24',
    attacksRight: true,
  },
  {
    key: 'herons',
    name: 'Teal Herons',
    short: 'HERONS',
    kit: '#0e8f8a', // deep teal
    trim: '#ffffff',
    sock: '#0a5e5b',
    attacksRight: false,
  },
];

// 5v5 formations, as fractions of the pitch (x across, y down). Home kicks off
// attacking right; away mirrors. Roles: GK, DF, DF, MF, FW.
export const FORMATION = [
  { role: 'GK', x: 0.06, y: 0.5, num: 1, name: 'Pip' },
  { role: 'DF', x: 0.24, y: 0.28, num: 2, name: 'Wren' },
  { role: 'DF', x: 0.24, y: 0.72, num: 3, name: 'Lark' },
  { role: 'MF', x: 0.44, y: 0.5, num: 7, name: 'Finn' },
  { role: 'FW', x: 0.62, y: 0.5, num: 9, name: 'Ash' },
];

export const AWAY_NAMES = ['Kai', 'Moss', 'Reed', 'Sable', 'Otto'];

export const CROWD_COLORS = [
  '#ffd23f', '#ff8fa3', '#7ec8ff', '#9dff8a', '#ff9f43',
  '#c77dff', '#ff6b6b', '#4ecdc4', '#f9f871', '#ffa8c5',
];

export const FLOWER_COLORS = ['#ff8fa3', '#ffd23f', '#c77dff', '#ffffff', '#ff9f43'];
