# Street Kick League: notes for Claude

An original 6-a-side brawler football game in the spirit of Goal 3 (Kunio-kun no Nekketsu Soccer League). It must **feel** like Goal 3 without copying its name, characters, art, music or levels. The current version is v1.2. The user-facing docs are in `README.md`, and the latest design review is in `docs/consult-report.md`.

## Hard rules
- The game must run opened straight from `file://`: vanilla JS, classic `<script>` tags (no ES modules), everything on `window.SKL`. Don't use image files that need pixel reads.
- All text is in English, and the game must fit every screen size.
- Don't hand-edit the stat values in `js/data/teams.js`. The **fm-scout** agent owns them (from FM26 data). Non-stat fields such as `celebration` are fine to edit.
- **game-consult** is read-only and writes only `docs/consult-report.md`.
- Keep the game stable after every change: run the self-test before moving on. Long sessions should stop at a stable point.

## Architecture
- `index.html` script order matters: core, then data, then `ball`, `player`, `team`, `ai`, `weather`, `match`, `shootout`, `draw`, `specialfx`, then the scenes, then `main`.
- Logical screen 384×224, buffer at 2× (`RES`).
- Fixed 60 Hz loop. The simulation runs at `GAME_SPEED 0.5` (30 Hz) through an accumulator, with interpolated drawing.
- A scene's `update()` returns `'keepInput'` on frames with no simulation tick, so key presses aren't lost.
- `js/core/`
  - `namespace.js`: constants and `U` utilities.
  - `input.js`: keyboard and gamepad. `ctrl(n)` gives P1/P2 controls; P2 is on the numpad or gamepad 0.
  - `loop.js`, `render.js`: the main loop and screen scaling.
  - `audio.js`: chiptune sound through Web Audio.
- `js/data/`
  - `sprites.js`: procedural chibi skeleton sprites, cached per look, pose, frame, facing and detail factor Z
    (Z = draw scale for close-ups, so cut-ins and cards are real detail, not blown-up pixels). Heads: `HAIR`
    styles, `BEARD` regions, `pixelFace` (in game) / `detailFace` (close-ups). `buildFront` + `CARD_POSES` draw the
    front-facing roster-card figure. `appearance(pData, team)` reads each player's `look` from teams.js.
  - `teams.js`: Japan and Turkey.
  - `specials.js`: the 10 special shots.
- `js/game/`
  - `match.js`: the core. State machine: kickoff, play, restart, goal, halftime, fulltime, pk. It holds the keeper/special duel, hit-stop, team commands and P2 control.
  - `shootout.js`: penalty shootouts. Kicks are timed by a clock and the keeper guesses a side.
  - `weather.js` (`SKL.Env`): pitch types (GRASS, SAND, STREET) and weather (CLEAR, RAIN, WIND, STORM, with puddles, wind and lightning).
  - `ai.js`: AI behaviour. Has TUNE, the difficulty presets EASY/NORMAL/HARD and `tuneFor`.
  - `team.js`: play styles, orders, `cmdCool`.
  - `player.js`, `ball.js`: player and ball physics.
  - `draw.js`, `specialfx.js`: drawing and special-shot effects.
- `js/scenes/`: `menus` (title, mode, team, conditions, controls, result), `roster` (SQUADS cards, styled after the user's
  reference image `Example images.jpeg`), `lineup`, `pause`, `matchscene`, `dev` (gallery, squad).

## Testing
Run headless Chrome from bash (find the path with `where chrome` or try `C:/Program Files/Google/Chrome/Application/chrome.exe`):
```
chrome --headless=new --disable-gpu --virtual-time-budget=900000 --dump-dom "file:///C:/Users/sozke/Desktop/Claude_Football_Game/index.html#selftest&n=8"
```
- The page DOM then holds JSON with: matches (score, goalInfo, specials, saves, cmds, env), shootouts, twoPlayer, p2Moves, checks, pkLog.
- Options: `&diff=EASY|HARD`, `&weather=STORM`, `&pitch=SAND`, `&pkN=4`.
- Last good baseline (Normal, 2026-12-18): 0 errors, all matches at full time, about 5–6 goals per match, about 55–65% of goals from specials. Easy has 0 specials; Hard has about 7 goals per match.

To take screenshots, use `--screenshot=out.png --window-size=768,448` with these dev hashes:
- Modes: `#watch`, `#play`, `#coop`, `#versus`.
- Screens: `#scene=gallery|squad|conditions|controls|mode|lineup|title`.
- Specials and frames: `#special=COMET`, `#ticks=N`, `#freeze`.
- Short halves: `#halfSeconds=N`.
- Conditions: `&weather=..&pitch=..`, `&boltTest`.
- Simulated key taps: `#press=KeyD,KeyD`.

## Status (end of 2026-12-18 session)
- Done:
  - All of game-consult's 1st and 2nd lists that the user picked: orders to the teammate on the ball, hit-stop and knockback, the keeper duel, specials as the main way to score, chunky chibi sprites.
  - The 3rd list: items 9, 13b, 18, 19, 20, 21 (local 2-player co-op and versus), 22, 23, 24.
- Open:
  - **Fix 14, league/cup mode.** Needs 4+ teams first, so ask fm-scout to add teams. Build it on `SKL.scenes.match.start(cfg, onFinish)`.
  - 11 players have no FM26 data yet. The user may paste their attribute tables.
  - Real keyboard/gamepad feel and audio haven't been checked by a human. Ask the user for feedback from playtesting first.
- 2026-12-18 later: per-player looks + roster cards done for JPN and TUR. New teams (ENG, ESP, ITA, GER) were started
  with fm-scout but the agents stopped at the usage limit before writing anything; re-run them (each writes
  `data/fm/<ID>.team.js`, then merge into teams.js and give the players `look` data in the same style).
  Away-kit clash swap (`Match.awayKitFor`) and `#selftest&teams=all` are ready for them. The user asked to pause game-consult.
- Known: Japan loses most CPU matches. That comes from the stats data, not a bug.
- How to pick up: ask what the user noticed in testing, fix that first, then optionally run game-consult for a 4th review.
