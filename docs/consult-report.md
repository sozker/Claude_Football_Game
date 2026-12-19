# Game consult – 2026-12-18 (third run, after the v1.2 follow-up batch)
## Summary
Street Kick League now covers nearly all of Goal 3's core loop: timed jump specials, the keeper push-back duel, brawling with hit-stop, direct orders to teammates, keeper punches, PK shootouts, weather, difficulty levels and play styles. All 12 fixes from this batch work. Lost duels now always score (43 of 43 in a 10-match harness), and none of the runs logged a script error.

The biggest gaps left:
- The **PK shootout plays like a lottery**. A normal penalty scores only 16% of the time, specials score 78%, and a human keeper who presses nothing still saves, so his input hardly matters.
- **Most specials jump 15-17 px sideways on their first frame.** ZIGZAG, TORNADO, BANANA and VANISH are the specials of most starting forwards, so this shows up in every match.
- **There is no local 2-player mode.** In Goal 3, a second player keeps goal for the first player's team, and up to 4 can play in versus mode.
- The **league and cup structure** (fix 14) is still missing.

New baseline (`#selftest&n=6`; the previous run's values are in brackets):
- 7.3 goals per match [6.2]. 27 of 44 (61%) were super goals [51%].
- 5.7 specials per match [4.8]. 79% of specials scored [66%]. Keepers reached 30 specials and won the duel 3 times.
- Keepers save 91% of the ordinary shots they reach [93%] and punch about 6 balls clear per match.
- About 48 knockdowns per match [54] and about 6.3 restarts per match [5.7]. No errors.
- Human-team matches gave 123-142 direct orders each, and 56% were obeyed.
- Shootouts: all 3 CPU vs CPU shootouts finished, scoring 3-2, 1-2 and 1-3. In the "human" shootouts nobody presses anything, so the human side ran out of time on every kick, as expected.

Scratch harness I wrote in the scratchpad: it loads the game scripts and wraps match functions; no game files were changed.
- 10 Normal matches on clear grass:
  - 6.8 goals per match.
  - 43 of 43 lost duels became goals.
  - 83 hit-stops per match [90], with 266 frozen sim ticks per match [350], about 9 s of real time.
  - 1 corner kick in 10 matches.
  - About 8 keeper punches per match, but 0 uppercuts.
- Special window: 9 of 34 airborne ticks, about 0.3 s, opening about 0.43 s after take-off. A running jump gives 9 of 39 ticks.
- Difficulty:
  - Easy: 4.7 goals per match. The CPU fires no specials, but the human team's teammates still do.
  - Hard: 7.0 goals and 6.5 specials per match.
- Weather (8 matches each):
  - Storm: 6.3 goals per match, about 11 lightning strikes and about 3.4 players zapped.
  - Wind: 6.8 goals per match, with ordinary goals at 2.9 per match against 1.7 on a clear day.
  - Rain on sand: 5.5 goals per match. Street court: 5.4.
- PK harness: 20 CPU shootouts, 192 kicks.
  - 106 specials, 83 scored (78%).
  - 86 ordinary kicks, 14 scored (16%).
  - 74 kicks were saved and 21 missed.
  - On Easy, only 22% of kicks scored, and a shootout lasted about 12 kicks.

## Fixes verified this run
- **Fix 4 – Keeper duel always scores when lost: DONE.**
  - Every player ignores the ball for 30 ticks and the duel stays inside the goal mouth (`match.js:471-473`, `531`).
  - The dead special-save code is gone (`match.js:405-413`).
  - Harness result: 43 of 43 lost duels scored.
- **Fix 2 – Special only at the top of the jump: DONE.**
  - `inSpecialWindow` uses `|vz| < 0.9` (`player.js:281-283`, `namespace.js:13`).
  - An early or late press gives a "MISTIMED" volley (`player.js:268-275`).
  - The "ting" plays and the sparkle shows (`match.js:241-250`).
  - The CPU uses the same window (`ai.js:226`).
  - The window lasts 0.3 s, which is fair if the player reacts to the ting.
  - The CPU mistimed only 4 shots in 10 matches.
- **Fix 16 – Keep inputs during hit-stop: DONE.**
  - Frozen ticks keep the presses (`match.js:128`, `matchscene.js:59-60`).
  - The freezes are now 2, 4 and 5 ticks (`match.js:630-633`).
  - Frozen ticks per match fell from 350 to 266.
- **Fix 6 – Running jump: DONE.** `vz` 4.0 and `vx` ×1.3 (`player.js:186-192`).
- **Fix 9 – Keeper punch and uppercut: PARTIAL.**
  - Punch-clears work, about 8 per match (`match.js:448-464`, `ai.js:377-382`).
  - The uppercut almost never fires: 0 in 10 Normal matches and 1 in 6 Hard ones. See fix 9 below.
- **Fix 7 – PK shootout: DONE, with balance and polish problems.**
  - Best of 5, then sudden death, with 7 s kicks and a human keeper (`js/game/shootout.js`).
  - The new problems are in fixes 19 and 20.
- **Fix 12 – Torn net and celebrations: DONE.**
  - The torn-net hole and the ball flying out the back show up in `#special=ZIGZAG` (`draw.js`, `match.js:794`, `802`).
  - Backflip, knee slide, airplane and pile-on all work (`player.js:146-169`).
- **Fix 17 – Readability: DONE.** Notices are drawn on a dark strip, an arrow points to an off-screen captain (`draw.js:335`), and a refuse sound plays (`match.js:272`).
- **Fix 13 – Difficulty: DONE.**
  - Small gap: on Easy, Goal 3 has neither side using specials (敵も味方も, ja.wikipedia). Here the human's teammates still fire them, because `tuneFor` returns Normal `TUNE` for the human team (`ai.js:23-26`). It's a one-line change if you want it to match.
- **Fix 8 – Play styles: DONE.** FREE / PASS / SHOOT on the lineup and half-time screens change the pass and shoot odds (`ai.js:262-299`).
  - Small issue: the keeper's row also offers a style, which does nothing.
- **Fix 10 – Weather and pitches: DONE.**
  - Puddles, rain, wind drift, lightning with a warning shadow and fleeing players (`js/game/weather.js`, `ai.js:57-65`).
  - Grass, sand and street pitches, and the conditions screen.
  - The goal tallies stay sensible on every surface and in every weather.
- **Fix 15 – Shoulder jump: DONE.** The selftest check passes, with a peak height of 63 (`player.js:203-221`). The CPU uses it too (`ai.js:225`).
- **Fix 18 – Gallery: PARTIAL.** It now has 36 poses in 11 columns, so a 4th row (FLIP1, FLIP2, BOOST) lands at y 218. Its labels fall off the screen and overlap the "SWITCH FIGURE" footer (`dev.js:56-58`).

## Fix list (do these in order)
### 22. NEW: Specials snap 15-17 px sideways on their first frame   [Impact: Med · Effort: S]
- Goal 3: specials come smoothly off the foot after the kick pose (feel note, not a sourced fact).
- Now: `Ball.update` places a special at `lerp(y0, targetY, prog) + path.dy` from the first tick (`ball.js:93-104`).
  - ZIGZAG's triangle wave starts at −1, which is a −17 px offset at t = 1 (`specials.js:10-17`).
  - TORNADO uses `cos`, which starts at full amplitude: +15 px (`specials.js:52-58`).
  - BANANA and VANISH fired from short range jump by `lerp/travel` (`travel` is 5-13 ticks).
  - The harness measured per-tick steps of 16-25 px against a normal 7 px. These are the specials of KUBO, MITOMA, GÜLER, YILDIZ, KADIOĞLU and ÇALHANOĞLU, who score most goals.
- Fix:
  - In the special branch of `Ball.update`, multiply `off.dy` and `off.dz` by `ramp = Math.min(1, s.t / 6)`.
  - Clamp the per-tick change of `this.y` to ±6 px (it catches up once `prog` reaches 1).
  - Optional: phase-shift ZIGZAG (`(t + 6) % 24`) and use `sin` for TORNADO's `dy`.
- How to check: run `#special=ZIGZAG&ticks=72&freeze` and `ticks=74`. The ball should still be next to the boot. In the harness, the largest special step should be ≤ 10 px.

### 19. NEW: PK shootout – make it a keeper guessing duel   [Impact: Med · Effort: S]
- Goal 3: PKs have a moving kicker and 7 s per kick, and the human controls the keeper when defending (obscurevideogames.com; gamecola.net).
- Now:
  - `keeperCheck` gives the keeper a reach of ±16 px in y (`match.js:398`) on a 42 px goal mouth. A keeper standing still in the centre reaches every ordinary penalty.
  - The normal save chance starts at 1.12 (`match.js:415`).
  - Result: ordinary penalties score 16% and specials 78%. In the selftest, a human keeper who pressed nothing still stopped 40% of the opposing kicks. Dives (`shootout.js:137-146`) barely matter.
- Fix: when `state === 'pk'`:
  - Keeper reach is ±7 px when standing and ±20 px while `gk.dive > 0`.
  - The normal save chance is about 0.55 + skill.
  - CPU keeper: pick a dive side when the shot is struck (`U.chance(0.45 + tackle*0.01)` to guess right) and set `dive`/`vy` the way `pkHumanKeeper` does.
  - Aim: ordinary penalties score about 55-65% and specials about 75%.
- How to check: the harness or selftest shootouts should convert about 60% overall. A no-input human keeper should save at most about 15%, and on Easy a shootout should last about 10 kicks, not 12.

### 21. NEW: Local 2-player – P2 keeps goal (co-op) and a VS mode   [Impact: Med-High · Effort: M]
- Goal 3: up to 2 players in the league mode, where 2P plays the keeper, and up to 4 in the versus mode, where 3P and 4P keep goal (ja.wikipedia: 熱血リーグモードでは最大2人…2Pがキーパー). OpenRetro lists 1-4 simultaneous players.
- Now: only "1 PLAYER VS CPU" and "CPU VS CPU" exist (`menus.js:177-181`).
  - `KEYMAP` has a single key set (`input.js:4-24`), although its comment already plans for a 2nd player.
  - Keeper control already exists for the PK (`shootout.js:137-146`).
- Fix:
  - Add a second key set, P2: IJKL to move, U/O/P to dive or pass, plus the Gamepad API.
  - Add the modes "2P CO-OP (P2 = KEEPER)" and "1P VS 2P".
  - Co-op: run `pkHumanKeeper`-style control on `team.gk()` during play, and use `keeper()` AI only when P2 is idle.
  - VS: the second team gets `human` with its own `humanControl(captain, inputSet)`.
- How to check: two people on one keyboard. In co-op, P2's dives decide saves.

### 20. NEW: PK and full-time polish   [Impact: Low · Effort: S]
- Now:
  - In the PK `'result'` phase, `pkUpdate` returns before any AI or input runs (`shootout.js:74`), so the keeper (and sometimes the kicker) keep their last input. In the screenshots, the keeper ran out of the box and the kicker ended up by the far touchline.
  - A ball parried over the touchline keeps flying and is drawn over the score HUD.
  - On "MISSED!", the subtitle names the keeper instead of the kicker (`shootout.js:178`).
  - In `'fulltime'`, `Match.update` returns before players update (`match.js:155-156`), so the "WIN ON PENALTIES" celebration (`shootout.js:204`) is a frozen pose.
- Fix:
  - In the result phase, idle and zero the inputs of the kicker and keeper, and freeze the ball once it's out (`b.vx = b.vy = b.vz = 0`).
  - Use `k.data.short` as the subtitle for MISSED and TIME UP.
  - In `'fulltime'`, still run `p.update` for players in `'celebrate'`.
- How to check: take a `#watch&halfSeconds=3&ticks=1800&freeze` screenshot. The keeper should be on his line and the HUD clean, and the winners should hop at the end.

### 9. Keeper uppercut practically never happens (rest of fix 9)   [Impact: Low · Effort: S]
- Goal 3: keepers fight for high balls and can uppercut the ball and attackers (gamecola.net).
- Now: an uppercut needs an opponent within 15 px of the keeper and a 40% roll (`match.js:457-461`). The harness logged 0 uppercuts in 10 Normal matches, against about 8 punches per match.
- Fix: use 22 px and 0.5. Also let an attacker who is jumping for the same ball (`q.state === 'jump'`) always be hit.
- How to check: the harness should show 1-2 uppercuts per match and "UPPERCUT!" pops on crosses in `#watch`.

### 23. NEW: Corners almost never happen   [Impact: Low · Effort: S]
- Goal 3: corners and throw-ins are normal restarts (obscurevideogames.com).
- Now: every keeper parry and punch goes out toward the field or the wing (`match.js:434`, `451`). The harness counted 1 corner in 10 matches, against 56 throw-ins.
- Fix:
  - About 30% of parries of fast shots (speed > 6) deflect behind: `vx = -dirOut * 1.5`, `vz` 3, `lastTouch = gk`.
  - Shots that are blocked near the line can also go behind.
- How to check: the harness should show about 1-2 corners per match.

### 24. NEW (optional): Goal count a bit high – let long-range specials be stoppable   [Impact: Low · Effort: S]
- Now: 6.8-7.3 goals per match, against the 4-6 target in fix 5, and 79% of specials score. The duel save chance only gains a distance bonus past 200 px (`match.js:408`), but the CPU fires specials from 55-180 px (`ai.js:273`). Distance therefore never matters, so there's no reason to get closer before shooting.
- Fix: use `Math.max(0, fromDist - 110) / 300` instead of `/600` beyond 200, and a base of 0.08.
- How to check: run `#selftest&n=6`. Expect about 6 goals per match, about 70% of specials scoring, and specials still more than 50% of goals.

### 13b. Easy: the human's teammates still use specials   [Impact: Low · Effort: S]
- Goal 3: on Easy, neither the enemy nor your own team shoots specials (ja.wikipedia).
- Now: `tuneFor` returns Normal `TUNE` for the human team (`ai.js:23-26`). On Easy there were 5 specials, all from the human side.
- Fix: on Easy, return `PRESETS.EASY.specialChance` for every team, and have `obeyCarrierOrder` skip the jump special (`ai.js:325`). Decide whether the captain himself keeps his special.
- How to check: running `#selftest&n=6&diff=EASY` should give 0 specials.

### 18. Gallery 4th row overflows (rest of fix 18)   [Impact: Low · Effort: S]
- Now: 36 poses in 11 columns put the 4th row at y 218 (`dev.js:56-58`).
- Fix: use 12 columns at 31 px and a row step of 52, or move the footer and runners lower.
- How to check: in `#scene=gallery`, all labels should be readable.

### 14. League and cup structure   [Impact: Med · Effort: L (when more teams exist)]
- Goal 3: a league against the other teams, with points, followed by a knockout cup (obscurevideogames.com).
- Now (still open): friendlies only. `match.result()` already carries the PK score (`match.js:856-864`), and `SKL.scenes.match.start(cfg, onFinish)` is ready.
- Fix: once there are 4 or more teams, add League → Cup mode. Use the shootout for knockout draws (the one tuned in fix 19), and save progress in localStorage.
- How to check: play through it.

## Already close to Goal 3
- Specials only at the top of the jump, with an audio and visual cue and a mistimed-volley fallback (fix 2).
- A keeper push-back duel that always pays off with a super goal and a torn net when the keeper loses (fixes 4, 12).
- Hit-stop with no lost inputs, big knockback tumbles and dizzy stars (fixes 3, 16).
- Running jump and shoulder jump (fixes 6, 15).
- Keepers punch crosses clear (fix 9).
- PK shootout: best of 5 plus sudden death, a 7 s moving kicker and a human-controlled keeper (fix 7).
- Weather and surfaces: rain puddles, wind drift, lightning, sand and street (fix 10).
- Easy/Normal/Hard (fix 13), and pre-match and half-time play styles (fix 8).
- Direct orders to the teammate on the ball, with obedience based on traits (fix 1).
- Chunky original chibi characters with team celebrations (fixes 11, 12).
- 6-a-side teams with 12-man squads, formations and captain choice. You control only the captain.
- Brawling: slides, charges, punches, stamina and knock-outs. No fouls, short halves, throw-ins and goal kicks.
- Readability: notices on a dark backing, an off-screen captain arrow, a refuse buzz, a radar and a scrolling camera with look-ahead (fix 17).

## Sources
- Japanese Wikipedia, くにおくんの熱血サッカーリーグ. Up to 2 players in league mode with 2P as keeper, up to 4 in versus mode, PK mode, and Easy meaning no specials for either side: https://ja.wikipedia.org/wiki/くにおくんの熱血サッカーリーグ
- OpenRetro entry. Players 1-4 simultaneous: https://openretro.org/game/6488835d-6bf4-4c3d-9675-be48857428a7
- Obscure Video Games, "NES – Nekketsu Soccer League": https://obscurevideogames.com/category/nes-nekketsu-soccer-league/
- Gamecola, "Localization Anxiety: Kunio-kun no Nekketsu Soccer League": https://gamecola.net/2014/09/localization-anxiety-kunio-kun-no-nekketsu-soccer-league
- Home of the Underdogs review: https://www.homeoftheunderdogs.net/game.php?id=3623
- Kunio-kun no Nekketsu Soccer League FAQ PDF. Special-shot timing near the jump peak, as summarized in search results: https://www.video-games-museum.com/en/faqs/Nes/5709-Kunio-Kun-no-Nekketsu-Soccer-League.pdf
- Notes on accuracy:
  - Goal 3's exact PK save rates and special success rates are not documented. Fixes 19, 22 and 24 are judged from feel and from this game's statistics.
  - The harness numbers come from a scratch page that loads the game scripts and wraps `Match` methods. No game files were changed.
