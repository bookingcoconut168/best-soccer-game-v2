# Sunrise Cup — Dawn Meadow Soccer

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bookingcoconut168/best-soccer-game-v2/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bookingcoconut168/best-soccer-game-v2/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A bright 5v5 soccer game played on a sunlit meadow at dawn: the coral Ember Robins against the teal Herons, a two-minute match with passing, pressing, shooting, sprint stamina, a rising ball, and a crowd that erupts when the ball crosses the line. Built for the [best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) on make.fun.

## Play it

Serve the `game/` folder with any static server, then open it in a desktop browser:

```sh
python3 -m http.server --directory game 8080
```

Then open http://localhost:8080. No build step, no network requests: every file the game loads lives under `game/`.

## Controls

- **WASD / arrow keys** — run (you drive the ringed Robin; control switches to the Robin nearest the ball)
- **SPACE** — shoot at the far corner (the ball rises)
- **X** — pass to the most open teammate
- **SHIFT** — sprint (drains the stamina ring above your player)
- **Click** — pass toward that spot, or shoot if you click near their goal
- **R** — restart after full time

## What is in here

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `buildDossier`
- `game/index.html` — the page; `game/styles.css` — the frame around the canvas
- `game/src/config.js` — every tunable number (pitch, teams, speeds, stamina)
- `game/src/random.js` — the seeded generator that makes the match reproducible
- `game/src/physics.js` — ball and player movement, goals, crossbar, tackles
- `game/src/teams.js` — the two squads and their formations
- `game/src/ai.js` — teammates making runs, opponents pressing, the keeper diving
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized whistle, kicks and crowd cheer (WebAudio, no files)
- `game/src/render.js` — morning sky, stands, striped meadow pitch, goals, scoreboard
- `game/src/match.js` — phases, clock, possession, passing, shooting, celebrations
- `game/src/main.js` — bootstrap and the fixed-step loop
- `screenshots/` — four real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).

---

Optional: earn referral rewards, a second way to make money — join make.fun with my link: https://make.fun/r/2qj54jr9
