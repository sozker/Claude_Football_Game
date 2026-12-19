# Game consult – 2026-12-19 (fourth run: player identity and Goal 3 move sets)

**Previously done:** checked in the code on 2026-12-19. All items from the first three lists are done except fix 14 (league/cup):
- Fix 22: special shots no longer snap sideways. The selftest's largest step per special is now 6 px or less.
- Fix 19: PK keeper reach is ±7 px standing and ±20 px diving (`match.js:472`).
- Fix 20: PK result phase inputs are zeroed and an out-of-play ball is frozen (`shootout.js:189-190`).
- Fix 9: uppercuts now happen (1 per match in some selftest matches).
- Fix 23: corners now happen (`match.js:520`).
- Fix 24: long-range specials can be stopped (`match.js:483`).
- Fix 13b: on Easy, nobody uses specials (`ai.js:25`).
- Fix 18: the gallery uses 13 columns (`dev.js:56`).
- Fix 21: co-op and versus modes exist.

## About the video (please read)
- I can't watch video. Fetching https://www.youtube.com/watch?v=Tdfi6ZoMSvE and YouTube's oEmbed endpoint gave only these:
  - Title: "Kunio-kun's Nekketsu Soccer League - GOAL 3 (Nintendo) - Longplay"
  - Channel: FARAWAY GAMER
- The page showed no description, chapters, comments or transcript. So **nothing below comes from watching the first 10 minutes**.
- Every Goal 3 fact comes from two GameFAQs guides, hosted as PDFs by Video Games Museum (see Sources):
  - Dammit9x's FAQ/Move List (2008), written from a fan-translated ROM. It has a full move list and each player's moves.
  - RCREX's FAQ (2004). It has notes on each opponent team.
- Where the two guides disagree, I say so. Anything marked *(inferred)* is my own design judgement, not a sourced fact.

## Summary
The core loop is already close to Goal 3: timed jump specials, the keeper duel, brawling with hit-stop, orders, PKs, weather and co-op/versus. What's missing is **player identity**.
- In Goal 3, every team member has a signature shot **plus one or two extra signature moves** from a move list:
  - special dribbles
  - charging or drilling attacks
  - spin jumps
  - a keeper's spinning punch
- Opponent teams differ in how *tough* they are. Weak players get hurt when they hit strong ones. Keepers can't be fouled and send attackers flying.
- In Street Kick League, every tackle, punch, slide and charge is the same move, scaled only by stats (`match.js:681-785`, `player.js:388-419`).

The plan:
1. Add a data-driven **signature tackle per player** (fix 25).
2. Add **toughness recoil** and **untouchable keepers** (fixes 26-27).
3. Add the **air attacks everyone has** in Goal 3: drop kick, diving header and volley-tackle (fix 28).

Those four items give the biggest gain in identity and feel for moderate work.

Baseline (`#selftest&n=4`, Normal, today):
- 5.5 goals and 4.5 specials per match.
- About 52 knockdowns per match. Keepers save about 80% of the shots they reach.
- 0 errors, and all matches reach full time.

## Fix list (do these in order)

### 25. Signature hard tackle for every player   [Impact: High · Effort: M]
- **Goal 3** (Dammit9x, sections 2c and 3a):
  - "Each Nekketsu member has one special shot and up to two other moves."
  - The defensive moves on the list:
    - an "Explosive Attack" (crouch + B near the ball carrier)
    - a "Drill Attack" (dash + A/B while an opponent has the ball)
    - a "Triple Accel" spin jump (jump while an opponent has the ball)
    - a keeper's "Tornado Punch"
  - RCREX describes whole opponent teams by their defensive move:
    - a "fast jump knee bash"
    - a "spinning jump move"
    - a "spinning drill move that can go through multiple enemies at once"
- **Now:** every player uses the same three attacks.
  - `slideTackle` (`player.js:388`)
  - `attack`, a punch or charge (`player.js:402`)
  - `resolveSlide` / `resolveCharge` / `hit` (`match.js:689-785`). Stats only scale damage.
  - The CPU picks between them using `aggro` alone (`ai.js:210-220`).
- **Fix:** add a new data file `js/data/tackles.js`. Load it after `specials.js` in `index.html`. It holds `SKL.TACKLES` and `SKL.tackleFor(pData)`.
  - Each move is a small table of numbers, so the code stays generic. All moves are original.

  | id | Name shown | What it does | Dmg ×(base `hit`) | Knockback | Range / travel | Startup / active / recovery (sim ticks, 30 Hz) | Stamina | Visual |
  |---|---|---|---|---|---|---|---|---|
  | RAM | BULLDOZER | Straight shoulder ram. Stops on the first hit, and the carrier always loses the ball | 1.5 | 4.5, launches (vz 3) | travels 70 px | 5 / 14 / 14 | 6 | `charge` pose, dust trail, speed lines, hit-stop 6, shake 4 |
  | DRILL | CORKSCREW | Body spins horizontally and passes through up to 3 opponents | 0.9 each | 2.5, upward | travels 80 px | 6 / 20 / 24 (dizzy) | 9 | `flip` pose spinning, spiral trail in team colour |
  | KNEE | SKY KNEE | Short hop knee. Hits at z 4-24, so it beats jumpers and shoulder-jumps | 1.3 | 3.0 | hop of 30 px | 4 / 8 / 16 (a whiff lands `down` 20) | 5 | `jump` pose with the knee forward, white star |
  | SCISSOR | SCISSOR SLIDE | Long two-footed slide. If it wins the ball, the carrier always falls | 1.1 | 3.0 | 1.4× a normal slide | 2 / 24 / 18 (a miss means `down` 50) | 5 | `slide` pose, double dust cloud |
  | DROPKICK | ROCKET BOOTS | Two-footed flying kick that lands the attacker on his back | 1.4 | 5.0, big tumble | arc of 40 px | 7 / 10 / 30 | 6 | new `dropkick` pose, flash ring |
  | LARIAT | WINDMILL | Spins on the spot twice. Hits everyone within 18 px (an anti-swarm move) | 0.8 | 2.5, outward | radius 18 | 3 / 16 / 10 | 7 | arms-out spin (`celebrate` frame plus rotation), whoosh |
  | HOOK | PICKPOCKET | Quick foot hook. Takes the ball straight to the tackler (`gainBall`) | 0.3 | 0.5 | 16 px | 2 / 6 / 6 | 3 | `kick` pose, green sparkle, "STOLEN!" pop |
  | HIP | HIP CHECK | Very short-range bump. The victim flies and knocks over anyone he hits ("pinball") | 1.1 | 6.0, sideways | 10 px | 2 / 6 / 8 | 4 | `charge` pose, big comic "BOOF" star |
  | GLOVES (GK only) | GLOVE CYCLONE | Keeper's spinning double fist. Only works in his own box. Clears the ball 120 px and floors attackers within 20 px | 1.0 | 5.0 | radius 20 | 4 / 12 / 14 | 8 | `gkpunch` pose with rotation, orange ring |

- **Who gets which move:** `tackleFor()` derives it from stats, so nobody hand-edits stats.
  - It reads an explicit `tackle` field first. That field is not a stat, so add it in `tools/build_squads.py` next to `look`/`special` if you want overrides.
  - Otherwise the rules, in order:
    1. GK: GLOVES
    2. strength ≥ 13: RAM
    3. tackle ≥ 13 and speed ≥ 11: SCISSOR
    4. aggro ≥ 13: DROPKICK
    5. speed ≥ 13: KNEE
    6. pass ≥ 13 and tackle ≤ 8: HOOK
    7. strength ≥ 11 and aggro ≥ 11: HIP
    8. Everyone else: `U.hash(name) % 3`, which gives DRILL, LARIAT or KNEE.
  - Check that every starting six ends up with at least 3 different moves.
- **Input (human):** hold run (W) and press the charge/punch button (S) without the ball.
  - Plain S stays the generic punch/charge, and A stays the generic slide.
  - Goal 3 also uses "dash + button" for its Drill Attack.
- **Code:**
  - `Player`: set `this.tackleId`.
  - `Player.prototype.signatureTackle(match, dx, dy)`: switch to state `'sig'`.
  - New `case 'sig'` in `Player.update`: run the startup, active and recovery phases from the table.
  - `Match.resolveSig(p)`: reuse the `resolveCharge` and `resolveSlide` hit tests with the table's range, pierce and z-band.
  - Give `hit(p, q, kind, mul)` damage and knockback multipliers.
  - Pop the move name with `textPop(p, def.name, color)`.
- **CPU:** in `tryAttack` (`ai.js:210`), when stamina > cost + 10 and the player's own `ai.sigCool` (about 150 ticks) has run out, use the signature move with chance `0.25 + aggro*0.02`.
- **How to check:**
  - Add a dev hash `#tackle=RAM` (staged like `#special=`) and take screenshots of each move.
  - Add a selftest counter `sigTackles: {id: n}`: expect 8-15 per match spread over at least 5 ids.
  - Knockdowns should rise to about 55-70 per match, no higher than 75. Goals should stay at 5-6.

### 26. Toughness: hitting a stronger player hurts you   [Impact: High · Effort: S]
- **Goal 3:**
  - RCREX on weak teams: "when they attack you with elbow smash… they will hurt themselves in the process of hitting you (you still get hit but you don't fall)".
  - On strong ones: "if you hit anyone here, you'll hurt yourself".
  - Some single players are tough, for example "1 player on their team you can get hurt if you try to hit him".
- **Now:** `hit()` never damages the attacker (`match.js:709-735`). Strength only scales damage by ±20%.
- **Fix:**
  - In `hit()`, for `punch`, `charge` and signature body moves (not slides or hooks), compute `gap = q.st.strength - p.st.strength`.
  - If `gap ≥ 3`: the attacker takes `gap*1.5` damage and goes to `hurt` for 16 ticks, pushed back `-push*0.6`.
  - If `gap ≥ 5`: the victim only goes to `hurt`, never `down`.
  - Show a "CLANG" star in grey. This makes strong players feel like walls.
- **How to check:** add a selftest counter `recoils`. Expect about 3-8 per match, mostly against the strongest players (strength 13 or more).

### 27. Keepers can't be fouled and send attackers flying   [Impact: Med · Effort: S]
- **Goal 3:** Dammit9x, 1c: "Goalkeepers are immune to direct attacks and always send attackers flying."
- **Now:**
  - Keepers are protected only while they hold the ball (`match.js:714`).
  - A slide on a keeper in his box only hurts him for 8 ticks (`resolveSlide`, `match.js:747`).
  - Elsewhere, keepers take normal damage.
- **Fix:**
  - In `hit()` and `resolveSlide`, when `q.isGK && inBox(q.team, q.x, q.y)`: the keeper takes no damage, and the attacker gets `knockDown(40, -push*1.2)` with a "BOUNCE!" pop.
  - This makes crowding the keeper a bad idea, as it is in Goal 3.
- **How to check:** in the selftest, add `keeperKnockdowns` (keepers knocked down in their own box). It should be 0.

### 28. Air attacks for everyone: drop kick, diving header, flying volley   [Impact: High · Effort: M]
- **Goal 3:** Dammit9x, 2b, moves every character has:
  - "Jump + A: Drop kick (attack the opponent)" when an opponent has the ball.
  - "Crouch + B / f/b + B: Diving header (attack and shoot)" when no one has the ball.
  - "Dash jump + B: Tornado kick (attack and shoot)" and "f + B: Flip kicks" while a pass is in the air.
  - All of these hit any player in the way *and* strike the ball.
- **Now:**
  - Without the ball in the air, the attack buttons do nothing. `attack` and `slideTackle` need `free()` (`player.js:388-405`), and `humanControl` calls them while airborne (`match.js:283-288`).
  - `strikeLooseBall` only shoots (`player.js:366`) and never hits a body.
- **Fix:** three moves.
  - **Generic drop kick:** in the air, without the ball, with the punch or slide button. Damage ×1.0, knockback 3, hits at z 0-20, and lands `down` for 20 ticks. A player whose signature is DROPKICK does the stronger fix 25 version instead.
  - **Diving header:** on the ground, run + shoot at a loose ball with z 2-14 within 20 px. A low flying dive (vx 3.5, z 4) that shoots on contact and floors opponents in the path (damage ×0.8). The player then lies `down` for 24 ticks.
  - **Flying volley:** a running jump + shoot that meets a ball in flight (`ball.passTo` set or `ball.vz` ≠ 0) is a heavy volley. It knocks over defenders in the ball's path for 10 ticks, using a light version of `specialCollisions`.
  - The CPU uses the diving header when the AI's existing "meet the ball with a header" branch (`ai.js:132`) fires near goal.
- **How to check:** selftest counters `dropKicks`, `divingHeaders` and `volleys`. Each should be at least 1 per match. Goal totals should stay at or below 6.5.

### 29. Signature dribble (2nd move slot) for attackers   [Impact: Med-High · Effort: M]
- **Goal 3:** Dammit9x, 2c/3a. Players carry dribble moves as signature moves:
  - "Mortal Dribble" (dash + up,up or down,down while holding the ball)
  - "Tsubame Return" (a jump while holding the ball)
  - The general "Dash + u,u/d,d: defensive dribbling attack"
  - Of the 12 Nekketsu players, 5 have a dribble or attack move as their second move.
- **Now:** the human carrier can only run, pass, shoot or jump. The CPU's "dodge" is just a sideways step (`ai.js:287-293`).
- **Fix:** add `SKL.DRIBBLES` in the same file as fix 25, with a `dribble` id per player (same rule-based assignment; FW and MF only).
  - **SPIN TURN:** a 360° spin that sidesteps 14 px. Invulnerable for 10 ticks, 4 stamina.
  - **ELBOW RUN:** for 24 ticks, the first opponent touched goes to `hurt` and the carrier keeps the ball. 5 stamina.
  - **HOP STEP:** a small hop with the ball (vz 2.5). Slides pass underneath. 3 stamina.
  - **AFTERBURNER:** 1.8× speed for 18 ticks with a speed trail. 6 stamina.
  - Trigger: with the ball, while running, double-tap up or down within 10 ticks. The CPU uses it in the "under pressure" branch with chance `0.3 + selfish*0.02`.
- **How to check:** a selftest counter `dribbleMoves`, about 6-12 per match. The share of tackles that win the ball should drop by about 10 points.

### 30. One shared "alternate" super shot from a directional press   [Impact: Med · Effort: S]
- **Goal 3:**
  - Dammit9x, 2c: "A regular special shot is done while pressing B without the D-pad. The alternate shot is done by pressing B with any direction… Each character has a specific special shot but they all have the same alternate shot."
  - "If done at medium or near distance, it quickly travels to the ground and bounces, possibly over the goalie."
  - RCREX lists the forward one as a heated header and the back one as an overhead kick. The two guides describe the input differently; both agree it is shared by all players.
- **Now:** at the peak, the D-pad's up/down only aims the player's own special (`player.js:285-295`, `goalTargetY`). There's no second shot type.
- **Fix:**
  - Add a shared `SKL.SPECIALS.BOUNCER` that no player owns. It flies low and fast, hits the turf at p ≈ 0.65 and bounces to z ≈ 26, just under the bar, over a standing keeper.
  - Fire it when **back + shoot** is pressed in the window. Up/down still aims the player's own special.
  - Cost: 70% of the player's own special. The CPU uses it 25% of the time it tries a special from more than 120 px.
- **How to check:** `#special=BOUNCER` screenshots. In the selftest, BOUNCER should be about 20% of specials and score about 60%, against about 75% for a player's own special.

### 31. Team defence style + keeper sweeper setting   [Impact: Med · Effort: S]
- **Goal 3:** the strategy screen has a defence setting and a keeper setting.
  - RCREX: "Tackle with elbow / both / sliding tackle or jump kick", and for the keeper "forward and goalie at the same time / sometimes comes out / stays".
  - Dammit9x: "how much defenders spontaneously attack opponents… how much the GK attempts to play the ball outside of his box".
- **Now:** styles exist only per player for attack: FREE, PASS or SHOOT (`lineup.js:51-79`, `ai.js:262-299`). Defence choice is fixed by `aggro` (`ai.js:206`, `ai.js:214-217`).
  - Small issue: the keeper's row still offers a style that does nothing.
- **Fix:**
  - On the lineup and half-time screens, add a team-level `defStyle` (BODY, MIX or SLIDE) and a `gkStyle` (STAY, NORMAL or SWEEP). Use the keeper's row for `gkStyle`.
  - BODY: `punchP` × 1.8, slides × 0.4, more signature moves.
  - SLIDE: slides and drop kicks only.
  - Aggression scales the opportunistic chance (`ai.js:206`): × 0.6, 1 or 1.6.
  - `gkStyle` scales how far the keeper comes out in `keeper()`.
  - CPU teams pick a default from the team's average strength (strong teams play BODY).
- **How to check:** run the selftest with each style and compare `knockdowns` and the slide/punch counts. There should be a visible gap, about ±30%.

### 32. Keeper personalities: catcher vs puncher   [Impact: Low-Med · Effort: S]
- **Goal 3:** RCREX's notes on each team show the keeper types vary:
  - "doesn't try to hold the ball… just tries to hit it away"
  - "tries to catch the ball if it is in the air"
  - keepers who come out "sometimes" or "never"
- **Now:** one rule for every keeper. A high ball (`rel > 17`) is punched, and everything else is caught or dived at (`match.js:512-534`).
- **Fix:** add `gkType` from stats.
  - If strength > tackle: PUNCHER. Punches when `rel > 10`, and also punches 40% of catchable shots faster than 6.
  - Otherwise: CATCHER. Punches only when `rel > 22`.
  - Show the type on the roster card.
- **How to check:** in the selftest, compare `punches` per keeper. Punchers should land about 10 or more per match, catchers about 3.

### 33. Double-tap dash and a faster "hustle"   [Impact: Med · Effort: S] *(feel inferred from the controls)*
- **Goal 3:** Dammit9x, 2b: "D-pad x2: Dash", then "D-pad x2: Hustle (run fast)". Each speed has its own jump ("Dashing jump", "Fast dashing jump").
- **Now:** a held run key gives 1.5× speed for 0.07 stamina per tick (`player.js`, `case 'normal'`).
- **Fix:**
  - Keep W, and also start a run when the same direction is tapped twice within 10 ticks.
  - A second double-tap while running gives HUSTLE: 1.8× speed for 0.14 stamina per tick. The jump from it gets vz 4.3.
  - Both are needed for signature moves that "start from a dash".
- **How to check:** reason from the code, then ask the user to playtest with a gamepad.

### 34. Conceding team reacts (slump/tears), scorer keeps the stage   [Impact: Med · Effort: S]
- **Goal 3:** RCREX on one team: "Unique thing about them is that if you score, they don't cry like everyone else". So the conceding team normally reacts visibly.
- **Now:** `scoreGoal` only sets the scoring team to `celebrate` (`match.js:860-890`). The other side just stands there.
- **Fix:**
  - During `'goal'`, put the conceding outfield players in a new `slump` pose: on their knees, head down, with 2-frame tear drops.
  - The keeper lies flat if the goal was a super goal.
  - Add an optional `stoic: true` team flag, a non-stat field in teams.js, for teams who just shrug.
- **How to check:** `#watch` screenshot during a goal. Both teams should show emotion.

### 35. Move list on roster cards and the subs screen   [Impact: Med · Effort: S]
- **Goal 3:** each player's profile lists his signature moves next to his stats (Dammit9x, 3a; the "captain profile" between halves).
- **Now:** roster cards show the look, the stats and the one special (`js/scenes/roster.js`). Tackles have no identity to show.
- **Fix:**
  - Add up to 3 lines per card: special, tackle (fix 25) and dribble (fix 29), each with an icon in the move's colour.
  - On the subs screen, show the incoming player's tackle name, so a sub becomes a tactical choice ("bring on the RAM").
- **How to check:** `#scene=squad` and `#scene=lineup` screenshots. No text should overflow at 384×224.

### 36. Ball float / self-juggle to set up specials   [Impact: Low-Med · Effort: M]
- **Goal 3:** Dammit9x, 2b: "A+B: Float the ball straight up (lose control)", with A to keep juggling, "u/d + A+B: Jump with the ball (keep control)", and moves "after jumping on the ball".
- **Now:** a jump with the ball always keeps the ball glued to the player (`match.js:396`). There's no pop-up.
- **Fix:**
  - Down + jump while standing with the ball pops it up (vz 4.5, 8 ticks of `ignore` for the popper).
  - The player can then jump into it and meet it at the peak for a special. This is a skill route to specials that avoids the 40% roll.
- **How to check:** a new self-check `popSpecial`, like the existing `shoulderJump` check, should pass.

### 37. Half length and match pace   [Impact: Low · Effort: S]
- **Goal 3:** Dammit9x, 1b: "Games consist of two 2-minute halves". Ties in the league go to PKs.
- **Now:** `HALF_SECONDS: 180` (`namespace.js:11`).
- **Fix:** add a 2-minute option, the Goal 3 default, on the conditions screen. Keep 3 minutes too; the stamina and sub systems were tuned for it.
- **How to check:** with `#selftest&halfSeconds=120`, expect about 4 goals per match.

### 14. League and cup structure (still open)   [Impact: Med · Effort: L]
- **Goal 3:**
  - Dammit9x, 1b: a league against 12 teams. "16 wins and 70 points" unlock the playoffs, then a 4-match knockout. Ties go to PKs.
  - RCREX describes the same league, followed by a championship.
- **Now:** friendlies only. There are 8 teams, which is enough now.
- **Fix:**
  - A double round-robin of the 8 teams, 14 matches, then a top-4 knockout, with PKs for draws (`shootout.js`).
  - Save progress in localStorage. Build it on `SKL.scenes.match.start(cfg, onFinish)`.
- **How to check:** play through it with `#halfSeconds=5`.

## Already close to Goal 3
- Timed specials at the top of the jump with a "ting" cue, one per player. All 10 move without snapping.
- Keeper vs special push-back duel, super goal and torn net.
- Hit-stop, knockback tumbles, dizzy stars and screen shake.
- Running jump and shoulder jump (Goal 3's "jumping on a teammate").
- Orders to the teammate on the ball. Pressing the button when the carrier is far away sends the nearest teammate to slide or charge, close to Goal 3's "Hold A/B: order teammate to slide/shoulder tackle".
- Weather and pitch types:
  - Goal 3 has grass, dirt and sand, with wet patches, wind and lightning (Dammit9x, 1e).
  - SKL has grass, sand and street, with puddles, wind and storms.
  - Not added (optional): Goal 3's electrified ball after a lightning strike, and moving tornadoes.
- PK shootouts with a keeper guessing game and a human keeper. 2P co-op with P2 in goal, and versus, as in Goal 3's 2P league and 4P match modes.
- Easy/Normal/Hard, with no specials on Easy. Pass and shoot styles for each player.
- 6-a-side, 12-man squads, captain-only control, 5 subs, and stamina cards.
- No fouls, throw-ins, corners and goal kicks. Keeper punches and uppercuts.

## Not recommended (checked)
- Goal 3's "team meeting" mood/items system (Dammit9x, 3b). It's a lot of menu work for a small effect on play, and it clashes with the FM-based stats. Revisit after the league (fix 14).

## Sources
- Video page (title and channel only; I couldn't watch the video): https://www.youtube.com/watch?v=Tdfi6ZoMSvE. Metadata via YouTube oEmbed: https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=Tdfi6ZoMSvE&format=json
- Dammit9x, "Kunio-Kun no Nekketsu Soccer League (Import) FAQ/Move List", v1.0, 2008 (GameFAQs guide hosted by VGM): https://www.video-games-museum.com/en/faqs/Nes/5709-Kunio-Kun-no-Nekketsu-Soccer-League.pdf
  - Used for: controls, air attacks, the move list, each player's moves, keeper immunity, the alternate shot, 2-minute halves, the league rules and the strategy screen.
- RCREX, "Kunio-Kun no Nekketsu Soccer League (Import) FAQ", v1.0, 2004 (hosted by VGM): https://www.video-games-museum.com/en/faqs/Nes/5710-Kunio-Kun-no-Nekketsu-Soccer-League.pdf
  - Used for: per-team defensive moves, toughness and self-damage, keeper types, the defence style option, conceding players crying, and the directional alternate shots.
  - Its button mapping ("A slide, B elbow bash") differs from Dammit9x's ("B shoulder tackle"). Both agree there is one slide and one body attack.
- Earlier sources (ja.wikipedia, obscurevideogames.com, gamecola.net) are listed in the 2026-12-18 report and were not re-used here.
- Notes on accuracy:
  - The frame data, damage and stamina numbers in fixes 25-29 are my original design values, tuned to this game's 30 Hz simulation. They are not taken from Goal 3.
  - All move names are original.
