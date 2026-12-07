// teams.js — builds the two squads from the formation in config.js.
// Each player carries its home position (where it returns to), its role,
// its stamina, and which way it is facing. Nothing here draws or decides.

import { PITCH, TEAMS, FORMATION, AWAY_NAMES, STAMINA_MAX } from './config.js';

export function createPlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    const def = TEAMS[team];
    for (let i = 0; i < FORMATION.length; i++) {
      const slot = FORMATION[i];
      // Home attacks right, so its x fractions run left to right; away mirrors.
      const fx = def.attacksRight ? slot.x : 1 - slot.x;
      const x = PITCH.x + fx * PITCH.w;
      const y = PITCH.y + slot.y * PITCH.h;
      players.push({
        team,
        role: slot.role,
        num: slot.num,
        name: team === 0 ? slot.name : AWAY_NAMES[i],
        x,
        y,
        hx: x, // home (formation) position
        hy: y,
        vx: 0,
        vy: 0,
        faceX: def.attacksRight ? 1 : -1, // facing the goal it attacks
        faceY: 0,
        stamina: STAMINA_MAX,
        sprinting: false,
        hasBall: false,
      });
    }
  }
  return players;
}

// Reset every player to its formation spot for a kickoff. The team that
// conceded kicks off: its forward starts on the ball at the centre spot.
export function resetForKickoff(players, kickingOffTeam) {
  for (const p of players) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.sprinting = false;
    p.stamina = STAMINA_MAX;
  }
  const forward = players.find(
    (p) => p.team === kickingOffTeam && p.role === 'FW',
  );
  forward.x = PITCH.x + PITCH.w / 2 - (TEAMS[kickingOffTeam].attacksRight ? 26 : -26);
  forward.y = PITCH.y + PITCH.h / 2;
  const mid = players.find((p) => p.team === kickingOffTeam && p.role === 'MF');
  mid.x = PITCH.x + PITCH.w / 2 + (TEAMS[kickingOffTeam].attacksRight ? 26 : -26);
  mid.y = PITCH.y + PITCH.h / 2;
  return forward;
}

export function teamOf(player) {
  return TEAMS[player.team];
}
