# Street Kick League: notes for Claude

An original 6-a-side brawler football game in the spirit of Goal 3 (Kunio-kun no Nekketsu Soccer League). It must **feel** like Goal 3 without copying its name, characters, art, music or levels. The current version is v1.6. The user-facing docs are in `README.md`, and the latest design review is in `docs/consult-report.md`.

## Hard rules
- The game must run opened straight from `file://`: vanilla JS, classic `<script>` tags (no ES modules), everything on `window.SKL`. Don't use image files that need pixel reads.
- All text is in English, and the game must fit every screen size.
- Don't hand-edit the stat values in `js/data/teams.js`. The **fm-scout** agent owns them (from FM26 data). Non-stat fields such as `celebration` are fine to edit.
- **game-consult** is read-only and writes only `docs/consult-report.md`.
- Keep the game stable after every change: run the self-test before moving on. Long sessions should stop at a stable point.

## Architecture
- `index.html` script order matters: core, then data, then `ball`, `player`, `team`, `ai`, `weather`, `match`, `shootout`, `draw`, `specialfx`, then the scenes, then `main`.
- Logical screen 384×224, buffer at 4× (`RES`, `SKL.render.setRes`; was 2× until 2026-12-21).
- Fixed 60 Hz loop. The simulation runs at `GAME_SPEED 0.5` (30 Hz) through an accumulator, with interpolated drawing.
- A scene's `update()` returns `'keepInput'` on frames with no simulation tick, so key presses aren't lost.
- `js/core/` (script order: namespace, input, render, audio, loop, touch)
  - `namespace.js`: constants and `U` utilities.
  - `input.js`: keyboard and gamepad (either pad plays). `ctrl()` gives the player's controls.
  - `loop.js`, `render.js`: the main loop and screen scaling.
  - `audio.js`: chiptune sound through Web Audio.
  - `touch.js`: phone/tablet controls on an overlay canvas `#touchpad` (stick RIGHT, buttons LEFT, user's choice).
    Each control presses the keyboard's key codes via `SKL.input.setKey/tapKey`, so game code is unchanged.
    Layout per scene (`mode()`: game / watch / menu). Menus: `UI.Menu` taps (`SKL.touch.tapIn`), hint text translated
    by `SKL.touch.hint`. In touch mode `render.view.sideReserve` (0.1) keeps a strip free at each side. `#touch` forces it.
- `js/data/`
  - `sprites.js`: procedural chibi skeleton sprites, cached per look, pose, frame, facing and detail factor Z
    (Z = draw scale for close-ups, so cut-ins and cards are real detail, not blown-up pixels). Heads: `HAIR`
    styles, `BEARD` regions, `pixelFace` (in game) / `detailFace` (close-ups). `buildFront` + `CARD_POSES` draw the
    front-facing roster-card figure. `appearance(pData, team)` reads each player's `look` from teams.js.
  - `teams.js`: JPN, TUR, ENG, ARG, BRA, FRA, ITA, ESP, MAR, EGY, IRN, GER, GRE, POR, USA, MEX (all FM27). Rebuild with `python tools/build_squads.py [IDs]`
    (kits, captains, numbers, looks live in that script; it picks the starting six by overall rating).
  - `ratings.js`: `SKL.playerOverall` (0-100, position-weighted), `SKL.groupRating`, `SKL.teamRating`,
    `SKL.displayName` (in-game mixed-case names, e.g. Kane, H.Ito, Kadıoğlu).
  - `specials.js`: the 10 special shots.
- `js/game/`
  - `match.js`: the core. State machine: kickoff, play, restart, goal, halftime, fulltime, pk. It holds the keeper/special duel, hit-stop and team commands.
  - `subshow.js`: the substitution scene (`match.subShow`, freezes play; skipped in silent self-test matches).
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
- The page DOM then holds JSON with: matches (score, goalInfo, specials, saves, cmds, env), shootouts, checks, pkLog.
- Options: `&diff=EASY|HARD`, `&weather=STORM`, `&pitch=SAND`, `&pkN=4`.
- Last good baseline (Normal, 2026-12-18): 0 errors, all matches at full time, about 5–6 goals per match, about 55–65% of goals from specials. Easy has 0 specials; Hard has about 7 goals per match.

To take screenshots, use `--screenshot=out.png --window-size=768,448` with these dev hashes:
- Modes: `#watch`, `#play`.
- Screens: `#scene=gallery|squad|conditions|controls|mode|lineup|title`.
- Specials and frames: `#special=COMET`, `#ticks=N`, `#freeze`, keeper dives `#watch&gkTest=up|down|high|mid`.
- Short halves: `#halfSeconds=N`.
- Conditions: `&weather=..&pitch=..`, `&boltTest`.
- Simulated key taps: `#press=KeyD,KeyD`.

## Status (end of 2026-12-18 session)
- Done:
  - All of game-consult's 1st and 2nd lists that the user picked: orders to the teammate on the ball, hit-stop and knockback, the keeper duel, specials as the main way to score, chunky chibi sprites.
  - The 3rd list: items 9, 13b, 18, 19, 20, 21 (local 2-player modes; removed again 2026-12-20 at the user's request), 22, 23, 24.
- Open:
  - 11 players have no FM26 data yet. The user may paste their attribute tables.
  - Real keyboard/gamepad feel and audio haven't been checked by a human. Ask the user for feedback from playtesting first.
- 2026-12-18 later: per-player looks + roster cards done for JPN and TUR. New teams (ENG, ESP, ITA, GER) were started
  with fm-scout but the agents stopped at the usage limit before writing anything; re-run them (each writes
  `data/fm/<ID>.team.js`, then merge into teams.js and give the players `look` data in the same style).
  Away-kit clash swap (`Match.awayKitFor`) and `#selftest&teams=all` are ready for them. The user asked to pause game-consult.
- 2026-12-19: fminside/sortitoutsi now block automated access (403 / Cloudflare); don't try to get around it.
  Workflow that works: the user saves each player's fminside page (Ctrl+S) into `team manual scrap/<Team>/`
  (git-ignored), then `python tools/fm_pages_to_json.py "<folder>" out.json` reads the attributes, build
  `data/fm/<ID>.json`, run `tools/fm_to_game.py`, append the block + `look` data. England was added this way
  from **FM27** pages (JPN/TUR are FM26). Spain/Italy/Germany squads were picked by fm-scout (Nov 2026 call-ups)
  but have no stats yet. Dev: `#watch&home=ENG&away=TUR`.
- 2026-12-19: forwards shoot when in range (`isFW` in ai.js carrier), mistimed jump shots are super shots 40% of
  the time, CPU half-time subs are like for like (self-test `subs.wrongPos` must be 0, `checks.earlyJumpSuperPct` ~40).
- 2026-12-19 later: 5 new teams + JPN/TUR rebuilt from saved FM27 pages; in-game names use `R.nameText`
  (system font snapped to pixels, slightly smaller, mixed case); 0-100 ratings on team select and the subs screen.
  Pushed to GitHub as v1.3 (commit b9f2ad3, 2026-12-19). Push only when the user asks.
- 2026-12-19 last: 5 subs per team (`SKL.MAX_SUBS`, no re-entry, `Team.available/subsLeft`); CPU also subs at stoppages
  (`Match.cpuSubsAtStoppage`, from setupRestart/setupKickoff). Bottom-corner stamina cards (`drawStaminaCard` in draw.js).
  Keeper dives: `Player.keeperDive(match, dirY, 'side'|'jump'|'block')`, poses gkdiveup/gkdivedown/gkjump/gkland, chosen in
  `poseOf`; dive direction comes from where the ball is heading (`ball.vy`). Dive length is tuned: longer dives raised goals
  to ~7/match. Self-test `subs.overLimit` must be 0, `maxTeam` ≤ 5. Easy: CPU never gets the 40% jump super shot.
- Kits (user's colour scheme): every team has a dark home `kit` and a light `away` kit, and the away side ALWAYS wears
  the away kit (`Match.awayKitFor`; also on team select and the lineup screen). Home shorts are dark too, away shorts light,
  so the side-view figure reads dark vs light. Keeper colours were picked to stand out from all 16 outfield kits.
  Kit blocks for ARG/BRA/FRA/ITA/ESP also live in `tools/build_squads.py` headers (keep both in step).
- Control (user request, after v1.3 push): the human plays `team.user`, not only the captain. `Match.updateControl` (run at the
  start and end of each tick) gives you the ball carrier; when the ball changes sides you get `closestOutfield`; Q /
  LB (`switchPlayer`) switches; the keeper is yours only while he holds it (1P). PASS-ME order removed (keys 1-3 only).
  Self-test `control`: onBallBad and offPitch must be 0, lostBallOk ~95%+, qOk ~all. The self-test's fake human (`autoUser`)
  passes/shoots, so goal counts in human matches are not a balance measure; use CPU-vs-CPU numbers.
- v1.5: stuck-player fix (a restart taker who lost the ball kept `mustPass` and stood frozen; now cleared when he no
  longer owns the ball, and a human taker passes automatically after 5 s). Self-test `stuck.count` and
  `throwInTakerFreed.mustPass` must be 0/false. Action animations: multi-frame `kick` (strike/follow-through/recover),
  `pass` (side-foot), `punch` (wind-up/jab/recoil, `reachF`/`fistF` stretch the arm past the big head), `slide` (low,
  leg out), `charge`; `actionLines` in draw.js adds motion lines; shots get a flash + speed lines, passes a ring,
  slides kick up turf. Check poses with the gallery (#scene=gallery).
- v1.6 (2026-12-19): CPU formations (`cpuStartFormation`/`cpuFormation` in ai.js, self-test `form`); keeper super saves
  (`js/data/supersaves.js` = 16 moves, one per keeper via `SKL.KEEPER_SAVE`; `js/game/supersave.js` = frozen
  sequence: cut-in, approach, contact, resolve; `SKL.MAX_SUPER_SAVES` 2 per team per match, also in shootouts;
  self-test `superSaves`, `superSaveOverCap` must be absent). Many new poses/frames (see README Animations);
  `p.dejected` = reaction pose, `p.koTo` = jog-back target at kickoff, `Match.walkOff` at half time, woodwork
  (`m.woodwork`, self-test `woodwork`). Stuck test now counts only players in the normal state. With super saves,
  CPU matches average about 4.5-5.5 goals.
- v1.7 (2026-12-19): knockdowns last at least `SKL.KO_TICKS` (150 = 5 s) with stars the whole time (self-test
  `knockdownTicks` = 150). CPU "last man" rule (`lastManInRange` in ai.js): in long-shot range with no team-mate nearer
  the goal he always shoots, a jumping super shot if no outfield opponent is within 32 (not on Easy); self-test
  `lastManPasses` must be 0, per-match `lastMan`. Restarts: the ball waits on the spot and the taker sprints to it
  (`match.restartRun`, `restartArrive`; nobody can pick it up meanwhile); self-test `restartRun.arrived/stolen`.
  With these, Normal CPU matches average about 8 goals, about 80% from specials (was about 5).
- v1.7b: `SKL.STAMINA_DRAIN` 0.67 scales run/jump/slide/charge stamina costs (not special costs or damage). Special
  cut-in 64 ticks (`onSpecial`), super-save intro `INTRO` 56: both about 1 s longer than before.
- Super shots: `SKL.MAX_SUPERS_PER_HALF` 2 per player per half (`p.supersHalf`, reset in startSecondHalf; use
  `p.superDef(match)` instead of SKL.SPECIALS[...] to ask if he may; self-test `supersPerHalf.overLimit` must be 0).
  The `stuck` and `control.gkBad` checks skip paused frames (cut-in + super save back to back = 160 frozen ticks,
  which used to show up as rare false 'stuck' reports). gkBad may still show 1 rare tick in play (harmless, known).
- Super shots: no two players in a team share one (`unique_specials` in build_squads.py; keepers get '-').
  Turkey's signature shots are WOLF (Güler)/DRUM (Çalhanoğlu, MF, moved from Yildiz at the user's request)/EYE/FERRY/TB2 (Yildiz: Bayraktar TB2 drone, z 34 cruise, `fly` drops 2-3 bomb particles with `grav` + `onLand` (new generic hooks in match.updateEffects), each `tb2Blast` stuns opponents within 16 px for 12 ticks; `blast`/`bomb` particle kinds in draw.js; keeper on the centre line holds it; self-test signature `bombs`/`bombed`), France's ROOSTER/TGV/GARGOYLE/GOLD (GOLD moved to Koné, MF, at the user's request)/BAGUETTE (Thuram: z 9, graze unless |dy| <= 2.5 and on the ground, then chest block 35% standing still / 12% moving; parry pops up and sideways, square keeper holds; self-test `grazed`/`chest`), Argentina's
  SUN/CONDOR/TANGO (the user's 4th, Glaciar Moreno, is unused: ARG has 3 FW), Brazil's JAGUAR/TAMBORIM/ARARA/WAVE,
  Italy's SHIELD/VESUVIO/VESPA/GONDOLA, Spain's TORO/CAPE/FLAMENCO + Olmo (MF) SPIRE (onParry may return 'in' = off the bar
  and in, credited to the shooter; KOI uses it too), Japan's KATANA/KOI/SHURIKEN + Kubo (MF) KITSUNE, England's LION/BIGBEN/SWORD/FOG (Rice MF has FOG; ENG is not built by build_squads, edit its `special` fields) (js/data/specials.js, with hooks aim/speedMul/fly/
  hitDefender/reach/skipKeeper/keeperMod/onKeeper/onParry/recoverT/heavy used by ball.js and match.js; drawings in specialfx.js).
  Self-test `checks.signature`: each fired 30 times, all must show their own rule (pierced/shoved/snapped/popped/spiked/orbited); goal rates should stay similar (~11-20 of 30).
- Faces (2026-12-21): `look` in build_squads `L(style, hair, skin, beard=, expr=, beard_color=, brow='thick'|'thin', brow_color=)`.
  Hair styles: bald buzz short quiff swept wavy curly curlytop spiky fringe long + fade receding sidepart messy longwavy.
  Beards: full short stubble goatee moustache chin thick. Expr adds 'smile' (closed mouth; 'grin' is open-mouthed).
  The user drops photo sheets in `team player faces/` (not to be published); Turkey is done from them. Check with
  `#scene=roster&team=TUR&page=0|1`. Match buffer stays 4x (8x gives no gain on 1080p, 4x the cost).
- Per-player faces (2026-12-21, all 8 teams from the user's photo sheets): `L(..., face={jaw, chin, head, ear, nose, eye,
  browY, stub}, cap=[r, frontX, frontY, topY, napeX, napeY, tone], hair_x=[[x1,y1,x2,y2,r,tone]], beard_x=[...], eyes='#hex')`
  in head units (radius 9, face toward +x, up = -y); tones: d = dark, l = light, s = shaved, b = beard. ENG looks are
  edited in teams.js directly. Compare with `#scene=faces&team=ID` (one big head per player). Calm brows are level now.
  B.A.Yilmaz (TUR) had no photo in the sheet and keeps his older look.
- Known: Japan loses most CPU matches. That comes from the stats data, not a bug.
- 2026-12-20: mobile touch controls (`js/core/touch.js`, README "Playing on a phone"). Checked with Playwright phone
  emulation (Pixel 7, iPhone SE/15 Pro Max, iPad Mini): stick, buttons, menu taps, pause, portrait overlay. Not yet
  played by a human on a real phone; ask the user how it feels (button size and spacing, stick dead zone 0.28R, run at 0.95R).
- Cache busting: every css/js URL in index.html has `?v=YYYYMMDD`. Change it on every push, or phones on GitHub Pages
  mix cached old files with new ones (seen 2026-12-20: old style.css + new touch.js pushed the game off-screen).
  touch.js also positions `#touchpad` inline so it can't be laid out beside the game again.
- 2026-12-20 later (user's phone feedback): 5th left button = RUN (hold) with the ball, SWITCH without (`situation()` in
  touch.js mirrors `Match.humanControl`; labels change: KICK/CHARGE/SLIDE when defending, THROW for the keeper, ORDER
  for a team-mate's ball). Buttons see-through, r = 0.09*vh; stick R = 0.2*vh, resting 1.75R in from the right edge.
  `SKL.touch.buzz()` only from `onSpecial` and `startSuperSave`. Conceding team: `dejectTeam` stops them dead and
  sets `p.dejected = 'cry'` (pose `cry` in sprites.js: fist rubbing the eye, faces `cry`/`cry2` with tears; keeper
  keeps `gkslump`); in the `goal` state everyone not celebrating gets zero input (they used to keep their last input
  and run off the screen).
- 2026-12-20: the 2-player modes (2P CO-OP, 1P VS 2P) were removed at the user's request, with all P2 code
  (match.p2/ctrl2, humanKeeper, team.p2role/p2Player, numpad keys, the self-test's twoPlayer/p2Moves). Both gamepads
  now drive the one player (LB switch also works now: it was missing from the polled buttons).
- 2026-12-20 (user request, after the onedio Goal 3 article): NES-style match screen, gameplay and menus untouched.
  `SKL.Sprites.nes` is set only inside `SKL.Draw.match` (try/finally), so menus/roster/lineup/result keep the detailed
  sprites (checked by pixel-comparing menu screenshots with the previous commit). Sprites in NES mode: raster Z=0.5 in play,
  flat base + shade, colours snapped to the 2C02 palette (`NES_PAL`/`nesColor`), 1-ring outline, `nesFace`, `skinNes`,
  `nesBall`. Pitch: `NES_GROUND` in draw.js (the PITCHES colours in weather.js still feed the conditions menu), one
  texture canvas per pitch built once (`buildPitchTexture`: speckle dashes, noise patches on an 8x4 grid, dithered rims,
  street slab joints, 2-px lines). Goals: 2-px mesh net (`G.net`), posts with a shade. Crowd: cached 12x13 fan sprites
  (`fanSprite`, poses sit / arms up / shout). HUD: `panel()`, `staminaBar()`, `portrait()` (player's own sprite clipped).
  Close-ups: `SKL.Draw.nesDim` (checker dither, no alpha) + `SKL.Draw.nesBand` (dark blue band, dark red when the move
  colour is blue, so black hair/outlines still read). Puddles/rain are solid NES colours too.
- 2026-12-21 bug fix: in full screen the stick did nothing in menus. The game picture gets wider and the stick's
  resting ring (`L.stickHome`) lay over it, so the touch counted as a menu tap. In menus a touch within 1.15R of
  `stickHome` is now always the stick (`onRing` in `onDown`). Checked with Playwright at 915x340 / 915x412 / 932x430 /
  1180x820 on title, mode and conditions.
- 2026-12-21 (user request): the lineup screen opens on START MATCH (`cursor = 13` in lineup.js `enter`), and shows
  `SKL.playerOverall` in each row (right-aligned at x 152, `UI.ratingColor`) and on `UI.playerCard`.
- 2026-12-21: play styles removed from the lineup and half-time subs screens (user request). Since the human controls
  whoever has the ball, the AI carrier logic (the only user of `p.style`) never runs for the human team, so the setting
  did nothing. CPU teams still get automatic styles from traits in `Team` (team.js); the human team stays FREE.
- 2026-12-21 (user: "we lost too much detail with the players"): players are detailed again, at higher resolution.
  `SKL.render.setRes(n)` resizes the buffer; `loop.js` calls it every frame with 4 when the scene has `hiRes: true`
  (match and pause scenes), else 2, so menus are unchanged (pixel-compared). `Sprites.draw` multiplies Z by RES/2 (in
  play Z=2, so `detailFace`; cut-ins up to Z=6) and snaps to buffer pixels; `ballCanvas(.., res)` builds a 44-px ball
  at 4x. `nameText` canvases are always built at 2x (`NAME_RES`) and scaled, so names look the same. `drawMatch` no
  longer sets `SKL.Sprites.nes` (the NES sprite code is kept but unused). Pitch, crowd, HUD and close-up bands stay
  NES style. 60 fps in headless Chrome.
- 2026-12-21 later (user: menus look low-res too): the buffer is 4x everywhere (`RES = 4` in render.js; the per-scene
  `hiRes` switch is gone). `drawCard` and `Sprites.draw` scale Z by RES/2, `drawBall` builds the ball at the drawn size
  (`res` up to 8), `nameCanvas` is built at the buffer resolution (font 13*RES/2 px, outline RES/2 px thick, cache key
  includes RES). The bitmap font is still drawn with logical-pixel blocks on purpose.
- 2026-12-21 (user: make the wolf of Bozkurt Volley clearly visible, enhance all supers): specialfx.js primitives snap to
  `SNAP` steps (RES on the pitch). `FX.drawFront` draws a hidden (transformed) shot's `front` into an offscreen stamp at
  zoom `fx.zoom || FX.ZOOM` (2; 2.2-2.5 for small/detailed ones) and buffer resolution, then glow (def.color) + dark
  outline; draw.js calls `FX.drawBehind/drawFront`. WOLF is redrawn with canvas paths (`wolfDraw`). The shooter cut-in
  shows the creature at zoom 4.5 (clipped to the band) from `dur - 22`. Visible specials: ball drawn at 1.5x, aura r 12.
  supersave.js: `emblem(ctx, d, x, y, r, t, ring)` per `d.fx` (also `SKL.SuperSave.emblem`), r 60 behind the keeper in
  the cut-in, r 20 ring around him in play; world effects scaled ~1.5x with thicker lines; drawWorld wrapped in save/restore.
  Contact sheets: scratch scripts render every FX / emblem. 60 fps headless.
- 2026-12-21 (user: super shots almost always score): when no super save fires, the keeper stops 20-30% of super shots
  (`SKL.SUPER_STOP_MIN/MAX`; the old chanceSave only moves it inside the band; penalties keep the old rule). A stop drops the
  ball dead in front of goal and knocks the keeper into his net for `SUPER_STOP_FALL` 30 ticks (`knockDown(.., short=true)`
  skips the 5 s KO minimum); the old SMOTHERED/BRACED/GREAT SAVE endings are gone (onParry 'in' still works).
  `Match.saveCooldown(gk)`: after parries, tips, punches and stops the keeper has `p.saveCoolT` = `KEEPER_SAVE_COOL` 30 ticks
  (keeperCheck, keeperGrab and the ball's ignore list skip him) so rebounds can be scored. Now 45 (1.5 s) at the user's
  request: per-match self-test `rebounds` (goals while the keeper recovers) ~17% of goals at 1 s, ~34% at 2 s, 26-38% at 1.5 s. Self-test per match
  `superStops` {tries, stops}: ~22%. Dev `&stopTest` forces stops. Full test after: 10.4 goals/match, 63% from specials.
- 2026-12-21 floating bug: gravity only ran in the jump/dive/down/celebrate states, so anything that ended a jump in mid-air
  (kick, hurt, restart reset) left the player hanging, gliding in the jump pose with frozen legs. player.js now drops any
  airborne player in the other states (not during a super-save pose). Self-test `floatPose.count` must be 0 (was 36 in 8 matches).
- 2026-12-21 shootouts: every kick at the LEFT goal (pkSetup sets att.attackDir = -1, def.attackDir = 1; halves never come
  after, the result screen ignores it), the ball starts at FW/4 (middle of the left half), 9 s per kick, the CPU kicker dribbles
  in before shooting. Super shots stopped 30-40% (`SKL.PK_SUPER_STOP_MIN/MAX`, measured 36%). Dev `#watch&shootout`.
  Each self-test shootout reports `superStops` and `superSaves`.
- 2026-12-21 tournament mode (user design): title START GAME -> `SKL.scenes.gameType` (TOURNAMENT / SINGLE MATCH; single
  goes to the old `mode` scene). `js/scenes/tournament.js`: `SKL.Tournament` (create: user in slot 0, 7 shuffled; QF pairs
  (0,1)(2,3) left, (4,5)(6,7) right; `rollConditions` GRASS 60 / CLEAR 50 %; `record`, `advance`; CPU matches run silently with
  the real engine, ~12 ms a frame (`queueRound`/`tickSims`), `simRoundsSync` for tests) and the two-sided bracket scene.
  `session.tournament` makes teamSelect one-step; `session.onMatchEnd` (= `Tournament.onUserMatch`) is passed to
  `match.start` by lineup.js / watch mode; the result screen shows only CONTINUE when `res.tournament`. The user is always
  the home side. Self-test `tournament.bad` must be 0, `tournament.flow` (result -> bracket sims -> SF ready) all true.
- 2026-12-21 lone runner (user: players alone at goal passed back and lost the ball): `aloneAhead` in ai.js = CPU carrier in
  the opponents' half with no team-mate more than 8 px ahead. Then `goAlone` runs instead of the normal carrier logic: never
  passes (also not on the way down from a jump); no defenders in his lane -> runs to a shooting spot (shootRange, |dy| < 48)
  and shoots (super shot if unmarked, as the last-man rule); defenders in the lane -> once per run picks a long-range super
  shot (50% when he has one) or a running hop over the nearest one (`ai.plan = 'hop'`, keeps the ball). Self-test
  `alonePasses` must be 0 (old AI: 925 in 8 matches); per-match `alone` {runs, shots, supers, longSupers, hops}.
- 2026-12-21 (user): every super shot costs `SKL.SUPER_COST` 20 stamina (was 10 until 2026-12-21 late) (set for all in specials.js; the `cost:` values in the
  defs are overridden). CPU subs (`cpuSubsAtStoppage`): 1st half only players below `SUB_FIRST_HALF` 0.10 (keeps 3 subs);
  2nd half players below `SUB_TIRED` 0.30, plus a schedule (all `MAX_SUBS` used by `SUB_ALL_BY` 0.8 of the half: most tired
  outfield player with a like-for-like bench man at least as fresh - defenders barely tire; never the keeper just for
  freshness, never a player who came on (`p.subbedOn`)). If no like-for-like change is left (JPN ENG ARG ESP: 2 bench MF, 1 MF
  starter) a spare MF comes on for the most tired FW (user's choice; self-test `subs.mfForFw`, `wrongPos` must still be 0).
  Self-test `subs.firstHalfFresh` must be 0; per-match `subsUsed` should be 5 for CPU teams (`benchLeft` shows why if not).
- 2026-12-21 tournament flags + scorers: `SKL.UI.flag(id, x, y, w, h)` in menus.js draws the 8 flags with canvas shapes
  (logical units, so the 4x buffer gives detail; unknown teams get a kit swatch). Used in the bracket (boxes now 66 wide)
  and the tournament rivals list. `SKL.Tournament.topScorers(n)` totals `res.events` of every played match (own goals out);
  view 'scorers' in the tournament scene (menu TOP SCORERS, dev `&tview=scorers`). Self-test: the scorer total must equal
  the cup's goals (counted in `tournament.bad`).
- 2026-12-21 (user request): SQUADS (roster.js) cards get an overall/position badge; confirm (S/Enter/OK) toggles a
  stats table (`renderList`, `COLS`, sort column with Left/Right, starters = `default`, best outfield value highlighted);
  back returns to the title (confirm no longer does). Dev: `#scene=roster&team=ESP&list`.
- 2026-12-21 (user: no buttons in menus on phones): touch.js menu mode draws no stick/buttons, only a back icon
  (`L.btn.back`, kind 'icon', taps Escape on release; hidden on title/result/half time) and uses the full width
  (`sideReserve` only in game/watch; `resize()` when the mode changes). A menu touch is a 'gesture': short = tap
  (`T.taps`, logical coords), long = swipe -> arrow key (swipe left = Right, up = Down). Scenes draw pills with
  `UI.touchButton(id, label, x, y, w, h, col)` and read them with `UI.touchTap(id)` (only drawn on touch screens);
  `UI.hint(text, touchText)`; `UI.touch()`. Tap targets: team select (arrows, NEXT/OK pill, tap own panel = back),
  lineup rows/formation/START/MAKE CAPTAIN, pause quit YES/NO, subs rows (tap once = select, again = take off),
  bench, formation ends, DONE, MAKE CAPTAIN; roster header (pill, team arrows, page/sort label, column heads);
  controls page and watch-mode half time: tap anywhere. Font has \u25C0 now. Test scripts: scratch tflow*.js.
  Later (user: options too close, not clearly buttons): on touch `UI.Menu.draw` -> `drawTouch` = framed buttons
  (`UI.buttonFrame`, `TB` row 27 / height 18 / gap 10), `opts.cols` (default 2 when > 4 items; result 2, tournament 3/2),
  value items get \u25C0 \u25B6 end caps (labels lose the \u2190 \u2192). Touch-only layout shifts: title figures at y 204,
  conditions notes at 180, pause box 320 wide. Keyboard layouts are unchanged.
- 2026-12-21 (user): halves are 2:30 (`HALF_SECONDS` 150); tournament button START MATCH (was NEXT MATCH). Fullscreen
  button on every screen = HTML `#fsbtn` made in render.js (label Fullscreen / Exit Fullscreen, pointerup because touch.js
  cancels touchstart; hidden without the Fullscreen API), placed by touch.js `layout()` via `SKL.render.placeFsButton`
  (top-right; in a touch match under the pause button). While fullscreen, render.js holds a Screen Wake Lock (re-asked on
  visibilitychange) so phones don't dim/lock. Title FULLSCREEN item reads EXIT FULLSCREEN when full. With a mouse the
  button fades after 3 s without movement (`.idle`), since on a full-window canvas it lies over the HUD.
- 2026-12-21 (user: tournament final screen buttons overlapped text / went off screen; check all menus): champion panel =
  captain at x 40, title + buttons in `CHAMP_X`/`CHAMP_W` (menu opts `maxW`, `pad` in `UI.Menu.drawTouch`). Corner icons: in
  menus the back arrow and `#fsbtn` sit in the side strips if they are >= `ICON_COL` 92 CSS px, else `render.view.topReserve`
  keeps a band above the picture (`MENU_BAND` 34 touch, 28 keyboard; `fit()` uses a top margin) and the icons go there.
  `placeFsButton(right, top, maxW, maxH)` shrinks the font (8-11 px) / wraps to fit (in a 16:9 match strip: 8 px). Back arrow
  hidden on the cup screen when it is over or results are coming in. Checker: scratch `uicheck.js [w h] [touch|keys]` records
  every R.text/nameText/buttonFrame/touchButton of one frame in 28 menu states and reports text under buttons, off-screen
  buttons/text, overlapping texts and icons over the picture's text (clean at 915x412, 667x375, 740x360, 812x375, 1180x820,
  keys 768x448 / 1280x720). `SKL.touch.layout()` exposes the control layout for it.
- How to pick up: ask what the user noticed in testing, fix that first, then optionally run game-consult for a 4th review.
- 2026-12-22 bug fix (user: super shot right by the byline broke the view and gave a goal kick): `specialShot` put the ball
  8 px in front of the shooter, i.e. past the goal line, so the cut-in froze play and the ball was already out. Now
  `Ball.startSpecial` keeps the start inside the pitch, and `Ball.tightAngle` marks a shot whose straight line would
  cross the byline outside the posts (`s.tight`): it slows along x (`xs`), reaches its target y just before the line,
  damps the path's swerve (`dyK`), hugs the line until it is in front of the mouth and never curls out for a throw-in.
  The keeper reaches 22 px across for such shots (was 7) and gets +0.2 save chance. Scratch test (60 shots from the
  byline): before 58 goal kicks / 2 goals, after about 30 goals, the rest saved or loose.
- 2026-12-22 (user: keep the shot's form in the keeper duel): signature shots already kept their creature in the duel, but
  it was drawn over the keeper. Now draw.js sorts the duel keeper (`m.duel.gk`) last and shifts the shot 5 px out from his
  gloves, so he is seen holding it back; `duelTick` adds a push-and-shove surge (sin, ~2 px) with a glove thump every 11
  ticks; `Match.duelShatter` breaks the creature apart in `def.color` at the end (into the net + 'BURST THROUGH!' when he
  loses, back out toward the pitch when he wins). Drawing only: outcomes are unchanged. The 10 generic shots stay glowing balls.
- 2026-12-22 bug fix (user: super shot just in front of the goal broke the screen for 2 s): `onSpecial` starts the cut-in
  inside a player's update, but the rest of that tick still ran: the ball stepped, `resolveBall`/keeperCheck could start a
  super save (or the old goal-line out) underneath the cut-in, and the two sequences mixed. Now `Match.update` skips the
  remaining players and everything after them once `this.cutin` is set that tick (only the camera updates), and
  `canSuperSave` also requires `!this.cutin`. Shot cut-in, then the keeper's own super-save cut-in, now play in order.
  Scratch repro: shooter 14 px in front of the keeper (infront.js).
- 2026-12-22 (user design, Street-Fighter-style rising uppercut, original name/look): keeper special RISING FIST,
  `js/game/uppercut.js` (after supersave.js). `Match.uppercutCheck` runs at the start of every play tick, before players
  move: an outfield carrier inside the defenders' six-yard box (`inSixYard`: |x - goal| < 27, GOAL_TOP-12..GOAL_BOTTOM+12)
  with their keeper within `REACH` 34 px (not down/hurt/in saveCoolT, `gk.upNext` cooldown 150 ticks) -> `startUppercut`.
  Frozen sequence like the super save (`m.uppercut`, `uppercutTick` from Match.update): INTRO 30-tick close-up
  (`SKL.Uppercut.drawOverlay`: gold band, keeper pose `uppercut` 0 -> 1/2 at 3x, fiery arc), DASH 8 (keeper slides
  goal-side of the attacker, crouched), contact (notice RISING FIST!, impact/ring/burst), keeper RISE 14 to z 38 + FALL 10
  with a fire trail (`drawWorld`), attacker flies FLY 44 ticks (`hurt` -> `flip` -> `tumble`, peak z ~48) to the middle of the
  keeper's half (`ownGoalX + attackDir * FW/4`) and lands with `knockDown(KO_TICKS)`; the ball lands 14 px beyond, loose.
  New sprite pose `uppercut` (3 frames, also in the gallery). Self-test `uppercut` {n, landedHalf, notDown (must be 0)},
  per-match `uppercuts`: ~1 a match. Dev `#watch&upTest`.
- 2026-12-22 (user: no stop/banner for the uppercut): RISING FIST now runs in live play. No INTRO close-up (drawOverlay
  removed), no notice, no screen flash; the clock and the other players go on. `Match.update` calls `uppercutCheck()` at
  the start of a play tick, skips `p.update` for `inUppercut(p)` (keeper + attacker), and runs `uppercutTick()` in place
  of ball.update/resolveBall while it lasts (the ball is scripted, nobody can take it in flight). If the state leaves
  'play' mid-move (whistle), `finishUppercut` ends it at once. DASH is 6 ticks now.
- 2026-12-23 Morocco (MAR, 9th team, from 12 saved FM27 pages in `team manual scrap/Morocco/`; faces from
  `images/images.png`, Bellaarouch had no photo so his look is generic). Captain Hakimi; Brahim Díaz and Saibari moved to FW.
  Shirt numbers are approximate picks. Kits: home Atlas Maroon #9a122a, away Mint Chalk #e6f2ea (user's colours). Shots:
  ATLAS (Rahimi; England already uses LION), BERRAD (Brahim), KOUMMYA (Ez Abde), ZELLIGE (Saibari); drawings in specialfx.js
  (zellige tile helpers `mosaicMorph`/`tilePath`). New special hook `onStop(match, gk, ball, D)` runs after a super-shot
  stop's standard drop (match.js; `D.s` = ball.special). Keeper super saves ATLAS_WALL (Bounou), SAHARA_SPIN (Bellaarouch).
  Flag `FLAGS.MAR`. The tournament draws 7 rivals from all other teams (`shuffle().slice(0, 7)`); the team-select rivals
  list reads '7 OF THESE N'. Signature test (30 each): ATLAS 16 goals, BERRAD 20, KOUMMYA 19 (early keeper commits made
  rarer), ZELLIGE 14. BERRAD's steam flinch rarely fires (needs a defender under the drop near goal).
- 2026-12-23 Egypt (EGY, 10th team, 12 FM27 pages in `team manual scrap/Egypt/`, faces from `images/images.png`; El Shenawy
  had no photo, generic look; Shobeir's page lacks 8 attributes (pace, acceleration, reflexes...), fm_to_game uses defaults).
  Captain Salah; AMR/AML/ST = FW (Salah, Marmoush, Mostafa). Kits: home Pharaoh Crimson #bc1620, away Papyrus #f5edd6,
  keeper sky blue #6ccaf6. Shots: EAGLE (Marmoush), PYRAMID (Mostafa), KHOPESH (Salah), SCARAB (Ashour, MF, user's choice).
  Keeper super saves WINGED_SUN (El Shenawy, glide) and SPHINX_GUARD (Shobeir, wall/rebound) with a new emblem fx 'sun'
  (winged sun disc) in supersave.js. Flag `FLAGS.EGY`. Rivals list rows fit 9 (rowH 110/(n-1)). Signature test (30 each):
  EAGLE 10 goals (20 super saves), PYRAMID 18, SCARAB 12, KHOPESH 16. The photo sheet lists El Said as AMC, his FM page MC
  (kept MF).
- 2026-12-23 Iran (IRN, 11th team, 12 FM27 pages in `team manual scrap/Iran/`, faces from `Iran/images.png`; Niazmand had no
  photo, generic look). Captain Taremi (my pick); Hosseinzadeh (AMC) moved to FW. Kits: home Persian Emerald #12804c, away
  Chalk Ivory #f2f0e8, keeper charcoal #34343c. Shots (my picks by style): CHEETAH (Ghayedi), CARPET (Hosseinzadeh),
  SAMOVAR (Torabi; steam ring stuns opponents within 18 px for 8 ticks), SHAHED (Taremi; 12-tick hover, then reline dive).
  Keeper super saves SHAMSEH_GRIP (Beiranvand, grip) and ZAGROS_FISTS (Niazmand, fists/giant), new emblem fx 'shamseh'.
  Flag `FLAGS.IRN`. Signature test (30 each): CHEETAH 16, CARPET 14, SAMOVAR 15, SHAHED 13.
- 2026-12-23 Germany (GER, 12th team, 12 FM27 pages in `team manual scrap/Germany/`, faces from `images/images.png`; ter Stegen
  had no photo, generic look; the sheet lists Kimmich DR, his FM page DM, kept MF). Captain Kimmich (my pick); Wirtz, Musiala,
  Gnabry (AMC) moved to FW. Kits: home Carbon #1c1e22 with red/gold trim, away Chalk #f0f2f5, keeper mint #7ef0b8. Shots (my
  picks by style): ADLER (Gnabry), AUTOBAHN (Musiala; slipstream nudges runners' vy once), MASSKRUG (Wirtz; z and the slam are
  timed by kKeeper(s, 0), i.e. distance to the goal line, foam ring stuns within 16 px for 8 ticks), TANK (Havertz; drawn as a
  modern boxy tank with a black-and-white cross marking). Keeper super saves RHINEGOLD_GLIDE (ter Stegen), BLACKFOREST_WALL
  (Baumann), new emblem fx 'oak' (oak-leaf wreath with acorns round a black-red-gold disc). Flag `FLAGS.GER`. Signature test:
  ADLER 10 (20 super saves), AUTOBAHN 16, MASSKRUG 16, TANK 17.
- 2026-12-23 Greece (GRE, 13th team, 12 FM27 pages in `team manual scrap/Greece/`, faces from `images/images.png`; Vlachodimos
  had no photo, generic look; Mandas's page lacks 6 attributes incl. pace/anticipation/positioning). Captain Tsimikas (my pick).
  FW = Konstantelias, Karetsas (AMC pages, the sheet says AMC/AMR), Tzolis, Pavlidis; Mantalos AMC on his page but MC on the
  sheet, kept MF (`pos` override). Kits: home Aegean Blue #125cb8, away Cycladic White #ecf3fa, keeper coral #ff5a5a. Shots:
  DOLPHIN (Tzolis; z by kKeeper(s, 0): skip, skip, leap), DORIC (Pavlidis), HOPLITE (Konstantelias), SIPHON (Karetsas; ember
  points in s.embers, opponents crossing one younger than 45 ticks get a 5-tick flinch + slow, once each). Keeper saves
  OLYMPIAN_GRIP (Mandas), POSEIDON_FISTS (Vlachodimos), new emblem fx 'meander' (Greek-key ring + laurel round a flag disc).
  Flag `FLAGS.GRE`. Signature test: DOLPHIN 13, DORIC 16, HOPLITE 14, SIPHON 11. The team-select rivals list (12 rows at
  13 teams, rowH 110/(n-1)) is about full; past 12 rivals it now uses two columns of short names (menus.js).
- 2026-12-23 Portugal (POR, 14th team, only 11 FM27 pages in `team manual scrap/Portugal/`: Diogo Costa, on the photo sheet,
  has no page, so Rui Silva is the only keeper (bench of 5 outfield) and has a generic look (no photo). Faces from
  `images/images.png`. Captain Bruno Fernandes (my pick); Bruno (AMC), Trincão, Guedes = FW. Kits: home Garnet #7a142c with
  dark green shorts, away Atlantic Chalk #e8f2ef, keeper terracotta #c8643c. Shots (my picks by style): IBWOLF (Ramos; ram,
  standing tackles shoved sideways 11 ticks, strong defender near the line may block), GALO (Bruno; kKeeper-timed lob,
  crows at the apex, landing pulse stuns within 14 px for 6 ticks, -0.15 for a keeper off his line, stops tip into the
  six-yard box), AZULEJO (Guedes; z 12 disc, edge clips 'CLACK' + 2-tick hit-stop, planted core-lane defender blocks 60%),
  ESPADA (Trincão; Koummya-style hook, snaps inside at kKeeper(s, 24) 0.55, tacklers stumble 7 ticks). Keeper super saves
  CARAVEL_GLIDE (Rui Silva) and ARMILLARY_WALL (mapped to Diogo Costa for when his page arrives), new emblem fx 'azulejo'
  (tile ring round a gold armillary sphere). Flag `FLAGS.POR`. Signature test: IBWOLF 13, GALO 18, AZULEJO 17, ESPADA 19.
- 2026-12-23 USA (USA, 15th team, 12 FM27 pages in `team manual scrap/USA/`, faces from `images/images.png`; Matt Turner had no
  photo, generic look; Freese's page lacks 13 attributes). Captain Pulisic (my pick); Tillman (AMC) moved to FW, Weah (WBR) is DF.
  Card name C.VICKERS (CARTER-VICKERS was cut off). Kits: home Liberty Navy #142a60 with red trim, away Starlight Off-White
  #f0f3f8, keeper pink #ff9ccc. Shots (my picks by style): BALDEAGLE (Pulisic; ADLER-like far-post plunge), TORCH (Tillman;
  GALO-like lob, glare stun within 14 px for 6 ticks), QUILT (Wright; AZULEJO-like disc), RAPTOR (Balogun; flat drive, 0.9x ->
  1.25x by halfway, shock cone 3-16 px ahead staggers runners 7 ticks once each, keeperMod by keeper speed, stops blasted
  toward the wing). Keeper super saves LIBERTY_GRIP (Freese), STRIPES_WALL 'STARS AND STRIPES' (Turner), new emblem fx
  'spangled' (red/white stripe rays, navy ring of 13 stars). Flag `FLAGS.USA`. Signature test (two runs): BALDEAGLE 14/9,
  TORCH 16/13, QUILT 7/15, RAPTOR 16/12 (low runs were mostly super saves).
- 2026-12-23 Mexico (MEX, 16th team, 12 FM27 pages in `team manual scrap/Mexico/`, faces from `images/images.png`; Malagón had no
  photo, generic look; Rangel's page has only 13 attributes). Captain Romo (my pick). Mora (AMC) moved to FW; Romo is DF (his
  page says DM, the photo sheet DC). Kits: home Aztec Green #0e6038 with red trim, away Limestone #f1ece0, keeper lime #d4f53c.
  Shots (my picks by style): GOLDEAGLE (Vega; BALDEAGLE pattern), TALAVERA (Alvarado; QUILT pattern), SOMBRERO (Mora; TORCH
  pattern), MACUAHUITL (Quiñones; heavy, slower start, late snap at kKeeper(s, 24) 0.7, standing tackles chopped 9 ticks,
  strong planted defender blocks 55%, tired keeper's stop pops a lively rebound). Keeper super saves SUNSTONE_GRIP (Malagón),
  SERPENT_WALL 'FEATHERED SERPENT' (Rangel), new emblem fx 'sunstone' (Aztec sun-stone). Flag `FLAGS.MEX`. Signature test:
  GOLDEAGLE 10 (14 super saves), TALAVERA 16, SOMBRERO 17, MACUAHUITL 15.
- 2026-12-23 (user: 16 teams now, make the cup 16 teams): `SKL.Tournament.SIZE` 16, rounds R16 (8) / QF (4) / SF (2) / F, `LAST` 3,
  `ROUND_NAMES` + `ROUND_PLURAL`. R16 matches 0-3 = left half top to bottom, 4-7 right. Bracket: six 56x21 box columns
  (`colX(c)`, gap 8): LAST 16 + QUARTERS per side, both SFs side by side in the centre at y 74 under the trophy (y 30), the
  final at y 114 fed by `dropJoint`; the current round's header turns white. Scores only, a cyan P marks the penalty winner
  (legend 'P = WON ON PENALTIES' at y 140 when any). Team select rivals panel: '15 RIVALS' (two columns of 8 / 7). Self-test
  `tournament`: 15 matches a cup, every round paired from the one before; `flow.qfReady` replaces sfReady. Dev `tround=0..4`.
- 2026-12-23 (user: the new 8 teams' shots looked tiled / low-res): specialfx.js no longer draws tile grids. `tilePath(.., style)`
  now paints a smooth shaded body once per shape/scale into a cache (`paintBody`: gradient + 'fur' | 'feather' | 'metal' |
  'wood' | 'fabric' | 'glaze' | 'stone' texture + highlight) and clips it in. New helpers: `limb` (tapered shaded legs/arms),
  `eyeBall`, `feather`, `wingFan` (layered feathered wings), `glaze` (ceramic gloss on the discs), colour helpers `mix/lite/dark`;
  `mosaicMorph` = glossy shards. Lion, cheetah, wolf, rooster, the four eagles, carpet, pyramid, sombrero and the Autobahn sign
  were redrawn. Drawing only, no gameplay change. Dev sheet: `#scene=fxsheet&ids=A,B,C,D` (big + in-play size, `&t=N`;
  `&bench` times drawFront into `<pre id="bench">`). In-play cost unchanged (~10-17 ms per 200 draws headless, same as before).
- 2026-12-23 (user): RISING FIST also hits attackers in the air. `uppercutCheck`: the carrier (ground or air) as before, or,
  when the ball is loose and no shot/special is flying, any opponent outfield player in the 'jump'/'kick' state, airborne, in
  the six-yard box within REACH (`uppercutReady(gk)` holds the keeper conditions). Such a victim has no ball (`S.hasBall`
  false): the ball is not scripted, it plays on through ball.update/resolveBall in Match.update (the keeper and the victim are
  on its ignore list meanwhile). Self-test `uppercut.air` counts them (~9 of 18 in 16 matches); a ball that goes out mid-move
  ends the uppercut at the whistle as before, so `landedHalf` can be a little below `n`.
- 2026-12-23 (user): puddles (RAIN/STORM) are twice the area: `SKL.PUDDLE_SCALE` = sqrt(2) scales rx (18-34) and ry (7-12);
  centres at x in [26 + rx, FW - 26 - rx] so no puddle reaches a six-yard box. Coverage ~11% of the pitch (Street ~8%), was ~5.6%.
- 2026-12-23 (user): lightning also in RAIN (WEATHERS.RAIN.lightning). A strike zaps every player within `SKL.BOLT_R` 72 px
  (was 18) and every player on the ground in any puddle (not in 'jump', z < 0.5); envStats zaps / puddleZaps (self-test env
  string 'bolts N zaps N wet N': ~15 + ~7 a match). Warning: tinted disc + turning dashed ring of radius BOLT_R, puddle rims glow.
  `SKL.Env.inPuddle(match, x, y)` exported. Later the same day (user): strikes every 15-30 s of play (`boltT` 450-900 ticks,
  first one too; the timer is not reset at half time), ~6 a half / 11-13 a match; CPU players no longer flee (the `flee` AI
  and `p.ai.flee` are gone), so a strike now knocks out ~3 in the zone + ~1 in puddles (~50 knockdowns a match, ~10 goals).
- 2026-12-23 (user: "make it a BMW sedan"): AUTOBAHN is drawn as a generic German sports sedan (`autobahnDraw` + `sedanWheel`
  in specialfx.js: metallic blue, chrome trim, LED lights, spinning alloys; overdrive lifts the nose, beams + exhaust pops).
  No BMW roundel or kidney grille on purpose (trademarks, the game is public). Drawing only.
- 2026-12-23 (user, from a photo `bayraktar_drone.webp`, git-ignored-by-hand, do not commit): TB2 redrawn (`tb2Draw` in
  specialfx.js, top-down): twin tail booms with red/white prop-warning bands, a tail panel on each boom end (flag on one),
  straight tapered wings with a dark leading edge, red-white-red roundels, bulbous nose + probe, pusher prop between the booms.
  Drawing only: update/behind (contrails, shadow lane) and the shot's rules unchanged.
  Then (user) redrawn again as in the photo: seen from below and the side (far wing up and back, short foreshortened near
  wing, tail panel above and below the booms, gear bay, camera ball), `FX.TB2.zoom` 2.5.
- 2026-12-23 bug fix (user: close-range super shots showed a round image at the keeper): a shot fired within ~35 px of the
  keeper reached him during its 5-tick morph (`s.t < 5`); the duel / super save freeze the ball and so s.t, and the morph
  ball stayed on screen the whole time. `FX.drawFront/drawBehind` now draw with s.t = 5 while `m.duel || m.superSave` and
  restore it (drawing only). Dev: `#special=ID&near=N` fires the demo shot from N px out (default 130), e.g. `near=34&stopTest`.
- 2026-12-23 (user): super shots fade with distance. `Match.superFade(team)` rolls once per shot (`s.fade` 0 inside
  `SKL.SUPER_FULL_RANGE` 140 of the goal line, 1 at `SUPER_MAX_RANGE` 320 = halfway; `s.spent = chance(fade)`; 0 in shootouts).
  keeperCheck: reach grows with fade (dy +26, dx +8, z +16), a spent shot skips skipKeeper and super saves (also in
  `superSaveScan`) and goes to `startDuel(.., saved, spent=true)`: no heavy carry-over, ends with the keeper holding it
  ('OUT OF POWER!' / 'HELD!'). ball.js: past 140 px of travel the shot slows, up to `SUPER_FADE_SLOW` 0.35 at 320.
  Self-test `checks.fadeRange` (30 shots from 100/180/240/330 px): goals ~16 / ~10 / ~6 / 0, 330 all spent. Per-match
  `fade` {shots, spent, far} and `superRoles` (FW/MF/DF, near/mid/far, cpuXX, mfAfterFw).
  AI: `fwSupersSpent(match, team)` (exported on SKL.AI) = no forward on the pitch can still hit one. Midfielders: think
  branch chance x2 (x4 when the forwards are spent, cooldown halved), a new in-range MF super rule (like the FW one), and in
  `goAlone` a closer marker is accepted (32 -> 24 / 16) and the long-super choice is 0.75 / 0.9 (was 0.5). CPU MF supers
  ~+17% (49 vs 42 per 16 matches; most MF in-range carries go through goAlone).
- 2026-12-23 (user): Diogo Costa added to Portugal (his FM27 page now in `team manual scrap/Portugal/`, look from the photo
  sheet: fade, short dark beard, thick brows; #22, card name D.COSTA). FMInside rates him CA 80 vs Rui Silva 70, so he starts
  (`'start': ['Diogo Costa']` in build_squads POR; the game formula gives 75 vs 76 because it weights aerial reach/strength).
  Rui Silva is the bench keeper. Super saves: Diogo Costa ARMILLARY_WALL, Rui Silva CARAVEL_GLIDE (both via SKL.KEEPER_SAVE).
  Portugal's team rating stays 80. Dev: `#special=ID&home=..&away=..` now picks the teams (the away keeper faces the shot).
- 2026-12-23 (user): the substitution scene shows positions. `queueSubShow` stores outPos / inPos / inRole (= `team.role(inn)`,
  the formation slot he takes); `posBadge` in subshow.js draws a framed GK/DF/MF/FW badge after each name in the squad-card
  colours, 'MF▶FW' when the sub plays out of position. The match notice reads 'SUB: X (MF AS FW) IN, Y (FW) OUT'.
  Dev: `#watch&subTest&subPos=MF` brings on a bench man of that position.
- 2026-12-23 (user): in the substitution scene the names are as tall as OUT/IN and the badges: `R.nameText(.., { size: k })`
  / `R.nameWidth(str, k)` build the name canvas at k times the font size (crisp, cached per k); subshow uses k 1.5, y - 1.25.
- 2026-12-23 (user): match STATISTICS on the result screen (menu REMATCH / STATISTICS / MAIN MENU, tournament CONTINUE /
  STATISTICS). `Match.pst(p)` = `p.ms` {goals, shots, passes, tackles, dist, saves, conceded, downs}, counted outside the
  shootout: onBallKicked / onSpecial (team.shots also no longer counts shootout kicks), scoreGoal, keeperCheck + duel +
  super-save start (saves), hit (tackle when the carrier lost the ball) and resolveSlide (won), knockDown (not `short`).
  `trackDistance` (end of each tick, only in play/restart, steps < 12 px) with `SKL.M_PER_PX` 0.1 (pitch = 64 m).
  `SKL.playerRating(s, isGK, conceded)`: 6.0 + goals 1.0, shots 0.1, passes 0.03, tackles 0.2, distance up to 0.5,
  downs -0.1; keepers saves 0.3, conceded -0.3, clean sheet 0.5; clamp 3-10. `Match.playerStats()` -> `res.playerStats`
  (per team, starters then subs). Result scene `stats` view (`updateStats`/`renderStats` in menus.js): one team at a time,
  touch BACK pill / tap the header to switch. Font gained \u25B2 \u25BC.
- 2026-12-26 (user): the get-up protection (`p.invuln`, no punches/charges/slides on him) is 30 ticks = 1 s (was 50) and the
  player no longer blinks while it lasts (the skip-draw line in draw.js is gone). Lightning and Rising Fist still ignore it.
- 2026-12-26 (user): a keeper super saves each super shot (by `def.id`) only once a half. `gk.ssDone[id]` is set in
  `startSuperSave`, `canSuperSave` refuses it (`superSavedBefore`), cleared in startSecondHalf and startShootout. The same
  shot again goes to the normal duel / stop rules. Self-test `superSaveRepeat` must be absent (counts repeats if any slip through).
- 2026-12-26 (user): STATISTICS has a TIME column (m:ss): `p.ms.secs` grows by the clock step for every on-field player while
  the clock runs (match.js 'play' case), `res.playerStats[..].secs`. POS moved to x 114, TIME at 166, other columns shifted.
- 2026-12-26 (user design): Kökçü (TUR, MF) has a new signature shot SIPAHI 'SIPAHI CHARGE' (was the shared SPLIT; teams.js line
  edited + build_squads.py + SIGNATURE list). specials.js: aim = goal middle, z 4, speedMul 0.45 for the 10-tick hoof-beat
  wind-up ('bounce' sfx + small shake every 3 ticks, 'HOOVES!'), then ramps to 1, 1.1 once `s.armed` (inside 76 px of the
  goal line, 'CHARGE!'). fly: tremor flinch (hurt 5 ticks, vy 1.2) once each for opponents 3.5-11 px beside the lane.
  hitDefender: fast sidestepper passes; planted DF (strength >= 13, within 34 px of the line, |dy| < 2.5) blocks 55% (40% once
  armed); else bowled (hurt 11, vy 2.8). keeperMod: braced (centred, stamina >= 50%) +0.08 else -0.08, +0.1 more with a DF
  holding the centre in front. onStop: tired keeper slides back 3 px, spill (always when tired, else 35%). Drawing `sipahiDraw` +
  FX.SIPAHI in specialfx.js (palette `SP`), drawn at 0.78 and centred during the cut-in (it is tall); new particle kind
  `crescent` in draw.js. Signature test counters cavalry / trembled / charged / sipSpill (30 shots: 10 goals, 19 super saves).
- 2026-12-26 (user: more realistic horse, keep it Turkish): `sipahiDraw` horse redrawn as a bay Turkoman warhorse: one silhouette
  path (croup, back, withers, arched crest, long face, rounded muzzle, jowl, deep chest, belly) with a smooth glossy coat +
  shoulder/haunch highlights, ears, eye, nostril, flowing mane/forelock and tail; jointed legs `hleg` (forearm/gaskin, cannon,
  pastern, hoof) driven by `gait` (front knees fold back, hind hocks forward). Tack: steel chanfron with turquoise inlay and a
  crimson plume, bridle + reins, bronze scale crinet on the neck, scale peytral with a crimson tassel, crimson felt saddle cloth
  with gold crescents, crupper with gilt studs. Rider, tuğ and gameplay unchanged.
- 2026-12-26 (user: nicer warrior): the Sipahi rider redrawn (sipahiDraw, leaning 0.16 rad into the charge): crimson cape with a
  rippling hem, round woven kalkan shield (crimson, gold spiral, turquoise ring, steel boss) on the far arm, crimson kaftan skirt,
  şalvar + yellow leather boot in a gilt stirrup, mail shirt with a small aynalı mirror plate, gold sash + hançer hilt, mail neck
  curtain, profile face (brow, eye, nose, beard, sweeping moustache), cheek guard, a shorter fluted şişak with gilded turquoise
  band, nasal and finial; crimson sleeve, steel kolçak vambrace, gloved fist, kilij with a flared yelman tip and gold inlay.
  Dev close-up: scratch sipzoom.js calls SKL.SpecialFX.SIPAHI.front on a big canvas. Drawing only.
- 2026-12-26 (user): Sipahi rider: the kalkan shield and the aynalı mirror plate removed; he wears a plain mail hauberk (mail torso
  with a sheen, mail hem over the hips, mail sleeve to the elbow), the rest unchanged.
- 2026-12-26 (user): Sipahi rider's crimson cape removed (the kaftan skirt over the saddle stays).
- 2026-12-26 (user: make every animal shot look like the real animal): specialfx.js redraws, drawing only. Shared helpers
  `qleg` (tapered leg + knee + paw/hoof/cloven), `coat(ctx, Path2D, top, mid, bot, ..., hair)` (gradient fill + fine hair),
  `sheen`, `belly`, `strokeLine`, `gaitA`. Drawers: `bullDraw` (TORO), `wolfDraw(.., o)` (WOLF; IBWOLF with `IBW` = Iberian:
  `signatus` stripes), `catDraw(.., CATS.LION|ATLAS|JAGUAR|CHEETAH)`, `birdDraw(.., BIRDS.BALD|GOLD|BLACK|STEPPE|CONDOR|MACAW)`
  + `wingDraw` (EAGLE, ADLER, BALDEAGLE, GOLDEAGLE, CONDOR, ARARA; the near wing is drawn last, also on the condor's
  early-return path), `roosterDraw(.., COCKS.GAULOISE|BARCELOS)` (ROOSTER, GALO), `koiDraw` (top view, travelling wave),
  `dolphinDraw` (common dolphin), `scarabDraw` (sacred scarab from above; `open` = wing cases splayed outward). The old tile
  drawers (jaguarShape, atlasDraw, cheetahDraw, ibwolfDraw, eagleDraw, adlerDraw, baldEagleDraw, goldEagleDraw, galoDraw) are
  gone. KITSUNE (fox mask) and GARGOYLE (statue) are not real animals and were left. Bench: 9-18 ms per draw headless, as before.
  Scratch close-up sheets: az.js (EX='{"burst":true}' for state), cut.js (cut-in + in-play frames).
