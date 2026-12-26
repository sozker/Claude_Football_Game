# Street Kick League (v1.2)

A 6-a-side arcade brawler football game that runs in any modern browser.
You don't need to install anything or run a server.

## How to start
Double-click `index.html`, or drag it into Chrome, Edge or Firefox.
Keep the folder together, because the game needs the `css` and `js` folders next to `index.html`.

## Controls
| Key | With the ball | Without the ball |
|---|---|---|
| Arrows | Move / aim | Move |
| W (hold) | Run (uses stamina) | Run |
| A | Long pass (in the air) | Sliding tackle* |
| S | Short pass | Shoulder charge / punch* |
| D | Shoot (Up/Down aims high/low corner) | Header / volley |
| E | Jump | Jump |
| Q | | Switch to your player closest to the ball |

\* If you are far from the opponent with the ball (more than about 40 px), A / S instead send
your nearest teammate to slide-tackle / charge him.
| **E, then D in the air** | **Special shot** (needs stamina; "SP" flashes in the HUD when ready) | |
| 1 / 2 / 3 | Team orders: All Attack / All Defend / Press & Mark | |
| Esc or P | Pause: substitutions, formation, controls, quit | |
| F / M | Fullscreen / sound on-off | |

You control whoever has the ball, marked by the arrow above his head; control moves to a teammate when he
receives your pass. When the other team wins the ball, you take your outfield player closest to it, and **Q** switches
to the closest other teammate. Your keeper is yours only while he holds the ball (S throws it, A / D kick it long);
saves are automatic. The captain wears the armband and takes kickoffs.
Teammates follow team orders depending on their **OBEY** trait and how tired they are. "OK!" means they will follow
the order and "NO!" means they won't. Press the same order key again to go back to NORMAL.

## Playing on a phone or tablet
Turn the phone sideways (landscape). A small **Fullscreen** button sits in the top-right corner of every screen
(it reads **Exit Fullscreen** while full screen; in a match it is under the pause button). While the game is full
screen the phone's screen stays on, so it doesn't dim and lock while you watch a CPU vs CPU match (Screen Wake Lock;
iPhones have no fullscreen in Safari, use "Add to Home Screen" there).
On-screen controls appear by themselves on touch screens:
- **Right thumb: the stick.** In a match, put your thumb anywhere on the right half and slide it. Push it to the
  edge of the ring to **run**.
- **Left thumb: the buttons** (big and see-through, so the pitch shows through them). Their names follow the play:
  - you have the ball: SHOOT, PASS, LOB, JUMP and **RUN** (hold);
  - the other team has it, or it's loose: KICK (volley/header), CHARGE, SLIDE, JUMP and **SWITCH** player;
  - your keeper holds it: THROW / KICK;
  - a team-mate has it (e.g. at a restart): SHOOT / PASS / CROSS marked ORDER tell him what to do.
  JUMP, then SHOOT at the top of the jump = special shot. Pushing the stick to the edge also runs.
- **Top left:** team orders ATK / DEF / PRS (tap again to cancel). **Top right:** II = pause, subs, formation.
- **Menus have no stick and no buttons**, and the picture uses the whole screen width. Every menu option is a framed
  button with space around it (two or three side by side where there are many). Tap what you want: menu items,
  the ends of a "← value →" line to change it, players in the lineup (tap one, then another to swap them), green
  pill buttons such as NEXT / OK / START CUP and MAKE CAPTAIN. Swipe left or right to change page, team or value
  (team select, SQUADS, conditions), up or down to change team in SQUADS. The round ← in the top-left corner goes
  back (in the pause menu it resumes the match). In SQUADS, tap STATS / CARDS, the arrows beside the team name, the
  page number, or a column of the stats table to sort by it. In substitutions, tap a player once to see him (and
  MAKE CAPTAIN), again to take him off, then tap who comes on.
- The first tap goes full screen on Android. On iPhone, use Share, then Add to Home Screen, for a full-screen game.
- The phone gives a short buzz only for super shots and super saves (the buttons themselves don't buzz).
- Turning the phone upright or leaving the browser pauses the match.
- A key press on a real keyboard hides the touch controls again. Test on a computer with `#touch` in the URL
  (the mouse then works as a finger).

## Adding teams (future versions)
Open `js/data/teams.js`, copy one team block, change the `id`, kit colours and the 12 players,
and the new team shows up in Team Select automatically. Special shots are defined in
`js/data/specials.js`.
The match engine takes `(home, away, options)` and returns a result object
(`SKL.scenes.match.start(cfg, onFinish)`), so you can build a tournament mode on top of it.

## Player data from Football Manager 2026 (the `fm-scout` agent)
This project includes a Claude Code agent, `.claude/agents/fm-scout.md`. In Claude Code, ask for example:
- "Use fm-scout to update all teams", to refresh every player's stats from FM26 attributes
- "Use fm-scout to add Brazil", to fetch the current squad (12 players), convert their FM26 attributes,
  pick kits and add the team to `js/data/teams.js`

The agent saves the FM attributes it finds (with source links) to `data/fm/<TEAM>.json` and converts them
with `tools/fm_to_game.py` (FM 1–20 to game 1–16), so the conversion is the same every time.

## What to improve next (the `game-consult` agent)
`.claude/agents/game-consult.md` compares the game's feel and mechanics with Goal 3. It writes a numbered,
prioritized fix list to `docs/consult-report.md`. Ask "Use game-consult to review the game", then tell
Claude "work on fix 3". The agent only gives advice and never changes the game code.

## Tuning
- Game speed and half length: `GAME_SPEED` (0.5 = half speed) and `HALF_SECONDS` (150 = 2 min 30 s) in `js/core/namespace.js`.
- Pitch length: `FIELD_W` in the same file.
- CPU behaviour: `SKL.AI.TUNE` at the top of `js/game/ai.js`. Keeper save chances (normal and special shots) are in `keeperCheck` in `js/game/match.js`.
- Character art: the poses are in `js/data/sprites.js`. Special-shot animations are in `js/game/specialfx.js`.

## Shooting and substitutions
- Forwards shoot whenever the goal is in range instead of passing back (often with a jumping super shot).
- Jump and shoot: perfect timing at the top of the jump is always a super shot; any other jumping shot has a
  40% chance of becoming one (`SKL.JUMP_SUPER_CHANCE` in `js/core/namespace.js`).
  On Easy the CPU side gets no super shots at all.
- **5 substitutions per team per match** (`SKL.MAX_SUBS`), made any time from the pause menu (Esc / P).
  A player who has been taken off can't come back (he shows as OFF on the bench).
- CPU teams substitute like for like (GK for GK, DF for DF, MF for MF, FW for FW): at half time, and during the
  match at a stoppage (throw-in, corner, goal kick, after a goal) when a player is nearly out of energy.
  They keep some changes for the second half.
- Every substitution plays a short scene: the board shows the numbers, one player walks off, the other runs on.
  S / Enter skips it. Dev: `#watch&subTest`.

## Super shots
- Each player may take at most **2 super shots per half** (`SKL.MAX_SUPERS_PER_HALF`); after that a jumping shot is a hard
  volley ("NO SUPERS LEFT") until half time, and the SP marker on the HUD goes out. Penalty shootouts don't count.
- **Range**: a super shot has full power from up to 140 px out (`SKL.SUPER_FULL_RANGE`, about the attacking third). Further
  out its power fades: it slows down as it travels and the keeper reads it better, and the further out it was struck the
  more likely it is to run "OUT OF POWER!", when the keeper always holds it ("HELD!"). From the shooter's own half
  (`SKL.SUPER_MAX_RANGE` 320) it always runs out: it can threaten the keeper but never scores. Penalties never fade.
- CPU midfielders go for super shots more readily than before, and much more once their forwards have none left.
- 10 shared super shots (Comet Blast, Lightning Zigzag, Rising Phoenix, Iron Cannon, Mirage Split, Dive Drill, Banana Bend,
  Ghost Shot, Rabbit Hop, Tornado Spiral). Within a team no two players have the same one; keepers have none (they have
  their own super saves instead).
- Turkey's attackers each have their own signature shot, where the ball turns into something else:
  - **Bozkurt Volley** (Güler): a grey wolf on a flat, straight line. Goes straight through defenders (a frost scuff, no
    tackle can stop it) but slows a little after the second one; stuns the keeper on contact. A keeper already in its
    lane is much more likely to parry it.
  - **Mehter Thunder** (Çalhanoğlu): a war drum on a heavy rising arc with a slow start. Its shock wave shoves defenders out
    of the lane; a defender who jumps into it can body-check it. It drives the keeper back hard and carries a tired one
    over the line, but a big keeper can brace and drop it at his feet.
  - **Evil Eye Ricochet** (Akgün): a nazar bead bent wide onto the near post, which snaps inside along the line past a
    keeper who went with the curve. A keeper already on that post (or a good one who reads it) can deal with it; struck
    from the middle there is no angle, and it comes off the post as a dead ball.
  - **Bayraktar TB2** (Yıldız): the ball turns into a slate-grey drone seen from above (long straight wings, inverted
    V-tail, spinning propeller, Turkish roundels), with wingtip contrails and its shadow on the turf. It climbs high over
    every header and slide tackle and drops 2-3 small bombs on the pitch behind it (3 on a long shot); each blast stuns
    defenders inside it for about 0.4 s without stopping the drone. The shadow shows the bombing lane, so a defender who
    sidesteps out of it is safe. It comes down under the bar at the end and is light: a keeper who holds the middle of
    his goal catches it cleanly, and a defender who leaps at the descent can head it down.
  - **Sipahi Charge** (Kökçü, MF): the ball shatters into an armoured Ottoman cavalryman on a bay warhorse (the rider
    leans into the charge in a chain-mail hauberk under a fluted conical helmet; steel face plate with turquoise, scale-mail neck guard and breastplate, crimson felt saddle cloth, a raised curved kilij and a crimson horsetail standard), kicking up
    crescent-shaped dust. A short hoof-beat wind-up (you hear and see it coming), then a straight, ground-hugging gallop
    down the middle of the box that gets heavier once it crosses the arc ("CHARGE!"). No curve at all. Defenders in its
    path are bowled aside (about 0.35 s stun); those right beside the lane flinch for about 0.15 s. An agile defender who
    sidesteps early escapes, and a strong centre-back planted dead-centre near goal can hold it off. A braced keeper in the
    middle of his goal does better, more so with a centre-back in front of him; a tired keeper who stops it slides back
    half a step and spills a fast, heavy rebound into the six-yard box.
  - **Bosphorus Ferry** (Yılmaz): a ferry skimming ankle-high (slide tackles go under it), then popping up into a lob
    that clears a keeper who came off his line. During the lob a defender can head it clear; a keeper deep on his line
    can still tip it away.
- France's attackers have theirs too:
  - **Coq Foudre** (Mbappé): a running Gallic rooster (golden hackles, mahogany wing, green-black sickle tail) on a diagonal drive into the far top corner, lifting late. Defenders
    can block it early (a strong one heading it fizzles it), but inside the box its spark aura knocks them away. Slow
    keepers struggle; one who reads the corner can palm it wide.
  - **TGV Express** (Olise): a high-speed train nose on rails (rail ties flash under it). Starts steady, then
    accelerates past the arc; no curve at all. It barges defenders aside with a stumble; two in a row slow it, and one
    met early can knock it off its line. A parry rockets back out off the keeper's gloves.
  - **Gargouille Dive** (Dembélé): a stone gargoyle lofted high over the defence, then a steep spike down past the
    penalty spot (its violet shadow shows how high it is). Ground tackles can't touch it; an early jump can contest
    the top of the arc. A keeper who stepped out is caught by the drop; one who stayed back catches it.
  - **Baguette Lance** (Thuram): the ball becomes a crusty golden baguette, tip first, shedding flour and crumbs. A
    needle-thin, dead-straight drive at chest height: it slips past defenders it only grazes (a puff of flour), but one
    standing square in its line can chest it dead. It knocks nobody over. Off the keeper's gloves its springy crust pops
    up and sideways into the six-yard box for a tap-in, unless he is square to it and smothers the tip.
  - **Tourbillon d'Or** (Koné, midfielder): a spinning gilded vortex bent round to the far post. If the keeper is covering it,
    it hangs and orbits in the goalmouth, then swings to the other side. Its slipstream tugs defenders in and tangles
    slide tackles; a parry spins back to an attacker, but a composed keeper can smother it.
- Argentina's forwards (Glaciar Moreno is not used yet: the squad has only three forwards):
  - **Sol de Mayo** (Messi): the Sun of May, 32 straight and wavy rays spinning like a sawblade in a sky-blue halo.
    Dead straight with no drop. Its glare makes defenders near the lane flinch (spoiling a late tackle); one planted
    square in front can still block it. A keeper square to it takes it in the chest, but one who only parries it is
    blinded for longer and the rebound drops into the box.
  - **Condor Andino** (Lautaro): a soaring Andean condor (white wing band and neck ruff, bare head) with its shadow right below it. Climbs over everything, drifts
    toward the near side on a thermal, then swoops down to the far post. Only a timed leap or a fast full-back near
    goal can stop the swoop. Beats a keeper camped on the near post; one holding the centre cuts the angle.
  - **Tango Cortado** (Prestianni): a crimson rose with gold, sky-blue and white ribbons. Fired brisk, it stops dead for
    a beat, then cuts forward on a new line away from the keeper. Slide tackles and charges are sold; a keeper who
    dives on the first kick is left stuck in his dive, but a patient one smothers it (little power).
- Brazil's forwards:
  - **Ginga Jaguar** (Vinícius): a galloping jaguar with rosettes, amber and green streaks at each cut. Two
    sharp jukes, then straight for the corner. A defender just holding his line gets skinned; one who closes the
    shooter down early can block it. A keeper who dives on the first juke is left leaning the wrong way; a patient
    one holds his centre and saves more.
  - **Samba Tamborim** (Raphinha): a spinning carnival drum with jingles and green-gold-blue feather plumes. It skips
    short hop, long skip, sharp pop (confetti each time it lands), skipping over slide tackles and boots, and slows
    after the third bounce. A defender who rushes it on the first hop kills it. Parries pop up high off the wrists.
  - **Arara Flare** (Rodrygo): a scarlet macaw in flight (red body, yellow and blue wings, long tail) shedding rainbow feathers. Launched wide toward the
    touchline, then whipped in to the far top corner. Only a tall centre-back leaping in the box or a quick full-back
    back on the line can stop it. A keeper hugging the near post is stranded; parries often go onto the bar.
  - **Pororoca Wave** (João Pedro): a tidal-bore crest of teal water and foam, wider than a normal shot. Steady pace;
    sweeps defenders off their lane. A parry shoves the keeper sideways and sends a fast rebound across the goal,
    but a keeper who steps square into the middle of it absorbs it.
- England's (3 forwards, so Rice plays the fourth):
  - **Lionheart Volley** (Kane): a charging maned lion with a St George's cross glint. A low, blistering
    volley; its roar breaks the poise of defenders in the lane. A strong centre-back holding his ground early can
    block it; a keeper square on takes it, but weaker keepers spill it back into the six-yard box ("GLOVE BREAK!").
  - **Big Ben Chime** (Saka): a bronze bell with a clock face whose hands race to twelve. Launched slow, it hangs high
    over the midfield, then at "BONG!" drops hard and fast. Defenders who jump early miss it, late ones are knocked
    off balance; a quick one who reads the drop clears it. The chime shockwave keeps a parrying keeper down longer.
  - **Excalibur Strike** (Foden): a silver broadsword, razor flat at the far side netting. Slices through one
    defender; a second one in the box deflects it off line. Beats a keeper already diving; if the shooter is tired
    (or just slightly off) it sails wide.
  - **Thames Fogger** (Rice): a pocket of fog lit by an amber gas-lamp eye. Goes misty through the middle third
    (defenders lose it), then reveals itself with a sharp bend away from the keeper. A keeper who dives at the reveal
    often goes the wrong way; a patient one catches it cleanly.
- Italy's forwards:
  - **Gladiatore Scudo** (Zaniolo): a crimson Roman shield with bronze trim and a golden eagle boss, sparks off its
    edge. A straight drive: single defenders bounce off it ("CLANG!"); two together slow it, and a calm pair holding
    the lane can absorb it. It drives the keeper back hard and carries a tired one over the line.
  - **Vesuvio Blast** (Retegui): a molten boulder with glowing fissures, trailing ash and embers. A steep mortar arc
    that crashes down near the penalty spot with a tremor that makes nearby defenders stumble, then skids on.
    Parries erupt upward off the gloves; a keeper who comes out to meet the drop smothers it.
  - **Vespa Drift** (Politano): a mint-green retro scooter with whitewall tyres and an amber headlight. Drifts wide
    along the edge of the box at a slow pace, then kicks its tail out ("VROOM!") and turbo-boosts at the corner away
    from the keeper. A quick full-back who steps in during the drift wins it; after the snap defenders are flat-footed.
  - **Gondola Slice** (Zaccagni): a black gondola with a silver prow and a tilted oar, riding a ribbon of canal water.
    A low S-curve that slips through gaps and past lunges, tucking in at the far post. A keeper who dives to match
    the first bend is wrong-footed; a patient one gathers it.
- Spain's forwards (and Olmo):
  - **El Toro Charge** (Yamal): a charging black fighting bull (shoulder hump, pale horns, red-and-gold ribbon) with steam from its nostrils,
    turf clods and a crimson dust trail. A dead-straight, ground-hugging drive: anyone standing in its lane is tossed
    sideways ("GORED!"); a quick defender already stepping out of the lane avoids it. From inside the D a weak parry
    is bulldozed; a strong keeper square on braces and stops it.
  - **Matador Cape** (Oyarzábal): a rippling crimson muleta with gold embroidery and tassels. It flies straight at
    the keeper's chest, then whips round him late ("OLE!") to the side he isn't covering. Lunging defenders whiff; a
    patient one can clip the cape mid-whip. Keepers often dive the wrong way.
  - **Flamenco Heel** (N.Williams): spinning mahogany castanets with gold sparks and crimson ribbons. It stops dead
    mid-flight and spins in place ("CLACK! CLACK!"), then fires faster on the last beat. Early jumps and slides miss
    the beat; a fast centre-back who reaches the stalled ball can clear it. Parries twist off the gloves to the far post.
  - **Sagrada Spire** (Olmo, MF): a stained-glass spire on a golden sunbeam, shedding prism motes. A pinpoint drive
    into the far top corner. It glints past defenders it only brushes, but a man squarely in its narrow path shatters
    it. Strongest from outside the box; parries are often tipped onto the underside of the bar and in.
- Morocco's forwards:
  - **Atlas Lion Roar** (Rahimi): a charging Barbary lion with a dark mane down to its belly, shedding ceramic dust.
    A slow-starting, ground-hugging ram straight down the middle with no curve. Defenders in its lane are mauled aside
    ("MAULED!"); a quick one stepping out of the lane escapes, a strong one in the box can absorb it. A keeper square on
    braces for it; a stopped lion spills heavily back into the six-yard box ("HEAVY SPILL!").
  - **Berrad Pour** (Brahim): a silver-and-emerald mint-tea pot. A steep lob that climbs over everyone ("OVER!"), hangs
    at the top, then pours down into the far corner under the bar ("POUR!"). Defenders under the drop flinch in the
    steam; a fast one who sprints back to the line can head it clear. Beats keepers off their line; a stop pops up awkwardly.
  - **Koummya Slash** (Ez Abde): a J-shaped dagger with a brass-and-emerald hilt. A fast, flat diagonal that bows out
    toward the wing, then hooks back in ("J-HOOK!"). Defenders are only grazed. A keeper who dives early for the first
    line is beaten; a patient one holding the centre catches it.
  - **Zellige Star Disc** (Saibari): a spinning eight-pointed star of cobalt, emerald, ochre and ivory tiles. A
    waist-high saw-drive with a slight drift: grazes shear off tiles ("CLACK!") and it carries on; only a defender
    planted squarely in its lane stops it. Stops ricochet off at sharp angles ("RICOCHET!").
- Egypt's forwards (and Ashour):
  - **Eagle of Saladin Dive** (Marmoush): a diving steppe eagle, trailing sand
    contrails. A fast diagonal that climbs just above the boots (slides pass under it), then swoops into the far
    corner ("SWOOP!"). Defenders clipped by a wingtip only flinch. Keepers camped centrally or on the near post are
    beaten; one who tracked the wing early, or a quick full-back covering the far post, gets to it.
  - **Great Pyramid Ram** (Mostafa): a faceted limestone pyramid with turquoise hieroglyphs and a blazing gold cap,
    kicking up desert dust. The slowest Egyptian shot, dead straight down the middle: anyone in its lane is ploughed
    aside ("PLOUGHED!"); a quick defender who sidesteps before the box escapes. A stop can carry a tired keeper back
    toward his line and spill into the six-yard box ("CARRIED BACK!").
  - **Golden Scarab Roll** (Ashour, MF): a glossy black sacred scarab (ribbed wing cases, rake-toothed head) pushing a little sun disc. A calm,
    ankle-high roll that bursts forward at the edge of the box ("WING BURST!"), under the keeper's dive. It ducks under
    standing blocks and slides ("DUCKED!", "WHIFF!"); only a defender planted in the central lane before the burst
    stops it. Keepers caught upright are beaten.
  - **Khopesh Hook** (Salah): a bronze sickle-sword with lapis inlay, spinning flat. It heads for the near post, then
    whips inward toward the far post ("SICKLE WHIP!"). Defenders only get a clink. A keeper who commits to the near post
    is beaten; a patient one holding the centre smothers it.
- Iran's forwards:
  - **Asiatic Cheetah Dash** (Ghayedi): a sprinting cheetah (solid spots, tear lines, ringed tail) stretched flat out with
    turquoise streak-lines. A flat, dead-straight sprint at waist-to-knee height, flat out almost at once. Late defenders
    only clip its tail ("TOO SLOW!"); one already planted in its lane stops it. Slow-reacting keepers are beaten in the corner.
  - **Persian Carpet Glide** (Hosseinzadeh): a rippling crimson-and-indigo carpet with a gold medallion and tassels. A
    wavy lob over presses and walls that hovers over the penalty spot, then dips under the bar inside the far post
    ("DIP!"). Beats keepers glued to their line; late tips spill softly. A fast full-back can get back and head it clear.
  - **Samovar Steam Blast** (Torabi): a brass samovar with cobalt and crimson enamel, embers under its base. A calm
    ground roller that rattles harder, then vents a steam blast near the box ("STEAM BLAST!") and surges into the bottom
    corner; the steam ring stumbles defenders close by ("SCALDED!"). A defender pressing square in its path before the
    arc kills it.
  - **Shahed Swarm Strike** (Taremi): a tiled delta-wing drone flanked by two wing-nodes. An elevated launch, a short
    buzzing hover over the edge of the box ("BZZ"), then a steep dive into the lower far corner ("DIVE!"). Late jumpers
    get buzzed; a firm block on the nose stops it. Keepers who dive at the launch are beaten; one holding the centre reads it.
- Germany's forwards:
  - **Bundesadler Dive** (Gnabry): a dark eagle with a red tongue in its open beak, shedding silver and
    gold feather shards. A fast diagonal that climbs over slides and plunges inside the far post ("PLUNGE!"); wingtip
    grazes are a gust flinch. Beats keepers camped centrally or on the near post; one who tracked the wing early, or a
    quick full-back on the far post, gets to it.
  - **Autobahn Blitz** (Musiala): a sleek metallic-blue German sports sedan (no maker badge), trailing red and white taillights. A
    dead-straight laser that hits a second-gear surge halfway ("OVERDRIVE!"); runners beside its lane are tugged aside
    by the slipstream. Keepers who go on the first speed are a beat late; a centre-back planted in the lane kills it.
  - **Masskrug Slam** (Wirtz): a dimpled glass beer stein with a foaming head. A heavy lob that climbs over everyone,
    hangs, then slams down just in front of the goal line ("SLAM!") with a foam splash that stumbles defenders close by.
    Punishes keepers glued to their line or rushing out; a fast full-back can head it clear during the hang.
  - **Tiger Tank Charge** (Havertz): a boxy grey-olive tank with churning tracks; its gun flashes at the arc ("BOOM!").
    The slowest of the four, an armoured ram down the middle: standing tackles bounce off and are shoved aside
    ("CLANK!"); agile defenders who step out of the lane before the box escape. A stop can carry a tired keeper back.
- Greece's forwards:
  - **Aegean Dolphin Leap** (Tzolis): a short-beaked common dolphin (dark cape, tan-and-grey hourglass flank, white belly), with diamond spray at each touch.
    Two low skips just above the turf ("SKIP!"), then a leap over the keeper into the upper corner ("LEAP!"). Slides whiff
    under it; a keeper who dives for the first skip is stranded; a tall centre-back timing a header at the top of the
    second skip kills it.
  - **Doric Column Ram** (Pavlidis): a fluted marble column with a Greek-key band, kicking up marble dust and laurel
    sparks. The slowest Greek shot, a heavy ram down the middle: standing tackles are bowled aside ("BOWLED!"); an agile
    defender who sidesteps before the box escapes. A stop can carry a tired keeper back.
  - **Hoplite Shield Phalanx** (Konstantelias): a round bronze shield with a crimson lambda, a gold key border and a
    spear glint. A flat drive at mid height down a tight diagonal with a wide hitbox: grazing tackles bounce off the
    rim ("CLANG!"); a centre-back planted in the lane stops it. A solid parry kicks a lively, high rebound.
  - **Greek Fire Siphon** (Karetsas): a brass flame-nozzle in crimson and soot tiles, jetting liquid fire. A fast
    turf-skimmer that leaves a burning trail for about 1.5 s: defenders crossing it flinch and slow ("HOT!"). Slow
    keepers are beaten under the gloves; a defender stepping into the lane early blocks it.
- Portugal's forwards:
  - **Iberian Wolf Prowl** (Ramos): a fawn-grey Iberian wolf with dark foreleg stripes, white lips and
    amber eyes, trailing mist and ceramic dust. A ground-hugging ram straight down the middle with a slower start and no
    curve: standing tackles are shoved sideways ("SHOVED!"); a quick defender who sidesteps early escapes, and a strong
    defender covering the goal line, or a keeper square to it, absorbs it. A tired keeper can spill it ("HEAVY SPILL!").
  - **Galo Crow Lob** (Bruno Fernandes): a black Barcelos rooster with a red comb and wattles and a green-sheened
    sickle tail. A steep lob that crows at the top ("COCK-A-DOODLE!"), hangs, then drops into the far corner under the bar;
    defenders under the landing flinch ("PULSE!"). Beats keepers off their line; awkward tips pop back into the six-yard
    box. A fast full-back near the line can head it clear.
  - **Azulejo Star Disc** (Guedes): a spinning blue-and-white tile medallion at waist height with a slight drift. Grazing
    tackles chip a tile ("CLACK!") and it keeps going; a defender planted in its lane stops it. Stops ricochet off at
    sharp angles. A keeper who holds the centre reads it; one who dives early is beaten.
  - **Espada Preta Slash** (Trincão): a dark iron sword with brass guard rings, throwing salt-spray sparks. A fast flat
    hook from the wing that snaps inside past the spot ("SNAP INSIDE!"); tacklers get caught in the guard rings for a
    short stumble ("TRAPPED!"). Keepers who dive early are beaten; a calm keeper holding the centre smothers it.
- USA's forwards:
  - **Bald Eagle Dive** (Pulisic): a diving bald eagle (white head and tail, dark brown body, yellow beak and talons) with
    contrail glints off the wingtips. A fast diagonal from the flank that climbs over late lunges, then plunges inside the
    far post ("TALONS OUT!"). Slides go under it; wingtip grazes are a light gust flinch. Beats keepers camped centrally
    or on the near post; one who tracks the wing early, or a fast full-back on the far post, gets it.
  - **Liberty Torch Lob** (Tillman): a verdigris torch with a stained-glass flame and a gold beacon trail. A steep lob
    that flares at the top ("BEACON!"), hangs, then drops into the far corner under the bar; defenders under the landing
    are dazzled ("GLARE!"). Beats keepers off their line; tips pop back into the six-yard box. A fast full-back near the
    line can head it clear.
  - **Star Quilt Disc** (Wright): a spinning Lone Star quilt medallion in crimson, navy, cream and ochre with a sawtooth
    border. Grazing tackles shear off fabric tiles ("CLACK!") and it keeps going; a defender planted in its lane stops it.
    Stops ricochet off at sharp angles. A keeper who holds the centre reads it.
  - **Raptor Stealth Strike** (Balogun): a grey faceted stealth jet with twin afterburners, a contrail and a Mach cone. A
    flat straight drive that hits full speed halfway ("MACH 1!"); a shock cone just ahead of it staggers opponents in its
    lane ("BOOM!"). Quick keepers react in time and blast it out toward the wing; a centre-back planted in the lane stops it.
- Mexico's forwards:
  - **Golden Eagle Dive** (Vega): a diving golden eagle with a gilded nape,
    shedding desert dust. A fast diagonal from the flank that clears low lunges and plunges inside the far post
    ("STOOP!"). Slides go under it; wingtip grazes are a light gust flinch. Beats keepers camped centrally or on the near
    post; one who tracks the wing early, or a fast full-back on the far post, gets it.
  - **Talavera Sun Disc** (Alvarado): a spinning glazed Talavera star in cobalt, marigold, terracotta and white. Grazing
    tackles chip off glaze ("CLACK!") and it keeps going; a defender planted in its lane stops it. Stops ricochet off at
    sharp angles. A keeper who holds the centre reads it.
  - **Sombrero Lob** (Mora): a wide crimson charro sombrero with a gold braid and turning tassels. A steep lob that spins
    at the top ("OLE!"), hangs, then drops into the far corner under the bar; defenders under the landing rim flinch.
    Beats keepers off their line; tips pop back into the six-yard box. A fast full-back near the line can head it clear.
  - **Macuahuitl Cleave** (Quiñones): a hardwood Aztec war club with jade inlays and obsidian blades along both edges.
    A heavy angled drive with a slower start and a late inward snap ("CLEAVE!"); standing tackles are chopped aside
    ("CHOP!"); a strong defender planted in the lane absorbs it. A tired keeper pops a lively rebound into the six-yard
    box; a fresh keeper holding the centre absorbs it.
- Japan's forwards (and Kubo):
  - **Katana Flash** (Mitoma): a drawn katana with a cobalt wave pattern on the edge, a cyan crescent slash, cherry
    blossom petals and a flash line ahead of the tip. The fastest shot in the game, flat and straight on a thin line.
    Defenders swing at empty air ("SLICED AIR!"), but one already planted in the exact lane takes it on the chest.
    Keepers even slightly off-centre are beaten; a tip still sends it skipping toward the corner flag.
  - **Koi Cascade** (Ueda): a Taisho Sanke koi seen from above (white, red patches, small black marks, long fins), on a ribbon of turquoise spray and foam.
    It skims low under standing blocks and slides ("SLIPS UNDER!"), then leaps up over the keeper's hands and drops
    under the bar. A keeper glued to his line is caught (parries can go off the bar and in); one who steps out and
    punches early takes it at the top of the arc.
  - **Shuriken Twin** (Doan): a spinning black-iron throwing star with glowing blue edges. Halfway ("CLINK!") it splits
    off a flickering grey decoy; the two fan out to opposite sides and meet again in front of the keeper. Defenders
    and the keeper must guess: lunging at the decoy ("WRONG STAR!") or diving at it leaves the way open.
  - **Kitsune Mirage** (Kubo, MF): a porcelain fox mask with crimson markings and two tails of blue fox-fire. Just
    ahead of the defence it vanishes in blue smoke (a blue ember marks the spot) and reappears half a step to the side
    on a new line ("MIRAGE!"). Defenders block empty turf; a keeper who stays central absorbs it.

## Kits
- Every team has a dark home kit and a light away kit. The home side always plays in its home kit and the away side
  always in its away kit, so the two teams are easy to tell apart. Kit colours are in `js/data/teams.js` (`kit` / `away`).

## Stamina and keepers
- Bottom left (home) and bottom right (away) show one player per team with his name and energy: the ball carrier
  for the team with the ball (yellow name and a ball mark), and the player closest to the ball for the other team.
- Keepers dive toward the side the ball is heading: a stretch up toward the far post, a flat dive toward the near
  post, a leap straight up for high balls, or standing big for shots straight at them. They land on the turf and get up.
  Dev: `#watch&gkTest=up|down|high|mid|post` fires a shot at the away keeper (`post` hits the woodwork).
- **Super saves**: every keeper has his own signature move for stopping a special shot (32 different ones, e.g.
  Rising Sun Grip, Tidal Wall, Giant Fists, Shadow Step). A cut-in announces it, then the keeper catches, punches,
  clears or turns the ball away. At most 2 super saves per team per match (shootouts included), and a keeper can super save each super shot only
  once a half (once in a shootout): the same shot again gets a normal keeper duel.
- **Stopping a super shot**: without a super save, the keeper still stops 20-30% of super shots (better keepers and
  some shots' own rules move it within that range). The ball drops dead in front of the goal and the keeper is knocked
  back into his net for a second ("STOPPED!"). Dev: `#special=COMET&stopTest` always stops it.
- **Rising Fist** (keeper special): carry the ball into the six-yard box with the keeper within reach and he strikes
  first, before you can shoot. It happens in live play (no pause, no banner): he dashes in from a crouch and rises
  with a fiery uppercut, and the attacker and the ball fly out to the middle of the keeper's half, where the attacker
  lands knocked down (5 s). Nobody can touch the ball while it flies; everyone else plays on. Works on CPU and human attackers alike; each keeper needs 5 s before the next one.
  Dev: `#watch&upTest`.
- **Going it alone**: a CPU player with the ball in your half and no team-mate ahead of him never passes back. With
  nobody in his way he runs on to a good shooting spot; with defenders in front he either hops over them (a running jump
  keeps the ball) or tries a long-range super shot.
- **Rebounds**: after any save that doesn't end in his hands (a parry, a tip wide, a punch, a stopped super shot) the
  keeper needs 1.5 seconds before he can save, catch or grab the ball again, so a team-mate following up can score
  (roughly 25-35% of all goals are rebounds).
- **Big, clear effects**: a shot that turns the ball into something (Bozkurt's wolf, the macaw, the bull, the ferry...)
  draws it 2-2.5 times bigger than before at the full screen resolution, with a dark outline and a glow in the move's
  colour; the shooter's cut-in shows the creature large as it flies off. Other specials draw the ball bigger with a wider
  aura. Every super save shows a big element emblem (flames, water, wind, sparks, stars, steel, smoke, leaves, cape)
  behind the keeper in its cut-in and around him on the pitch, and its shields, arcs and shockwaves are bigger and bolder.
  This is drawing only: the ball's size and physics are unchanged.
  Dev: `#special=COMET&ss=TIDE_WALL` plays a given one (ids in `js/data/supersaves.js`).
- **CPU formations**: against a clearly stronger side the CPU lines up 2-2-1 (it may go 1-2-2 against a weak one).
  During the match it goes 1-2-2 when chasing a goal and 2-2-1 to protect a late lead ("TUR SWITCH TO 1-2-2").

## Match screen
- The match screen mixes an 8-bit (NES) style setting with detailed players: the players keep their full art (faces,
  shaded hair and kits) and the match is drawn at 4x resolution, so they look sharper than before; the pitches have a speckled texture with worn, blocky patches (green grass with
  mown bands, orange sand with dark patches, grey street slabs) and chunky 2-pixel lines; the goals have a dense mesh net;
  the crowd is rows of little pixel fans; and the HUD uses black panels with white borders (score bar, stamina cards
  with a head-and-shoulders portrait, a mini-map in the pitch's own colours). Cut-ins, super saves, the substitution
  scene and shootouts use the same style. Every screen, menus included, is drawn at 4x resolution, so figures, roster
  cards, balls and names are sharp; the blocky letters are the game's pixel font on purpose. (8-bit players are still available in code: `SKL.Sprites.nes = true` inside `SKL.Draw.match`.)
- Bottom corners: each team's player nearest the ball (or on it) with his stamina; just above it, the team's current
  formation (e.g. 2-1-2, which the CPU changes during the match) and its order (NORMAL, ALL ATTACK, ALL DEFEND, PRESS & MARK).

## Match statistics
After every match the result screen has a **STATISTICS** option. It shows one team at a time (Left/Right or the arrows
at the top switch teams, A or S goes back): every player who played, with time played (minutes:seconds of the match clock), goals, shots, passes, tackles (ball won off
the carrier by a slide, punch or charge), distance covered in metres and a match rating. Substitutes are marked with
a green up arrow (came on) or a red down arrow (went off); the last row is the team total.

The rating starts at 6.0: +1.0 per goal, +0.1 per shot, +0.03 per pass, +0.2 per tackle, up to +0.5 for distance,
-0.1 each time he was knocked down. Keepers also get +0.3 per save, -0.3 per goal conceded and +0.5 for a clean sheet.
It is capped between 3.0 and 10.0, and the best rating in the team is highlighted. Penalty shootouts don't count.

## Knockdowns, shooting and restarts
- A knocked-down player stays on the turf for 5 seconds with stars circling his head, then gets up.
- CPU players never pass back when they are the last attacker in shooting range: they shoot, and if nobody is
  marking them they go for a super shot (not on Easy).
- Throw-ins, corners and goal kicks: the ball waits on the spot while the taker sprints over to it.

## Animations
- Actions: header, throw-in (ball overhead, then release), keeper catch and underarm throw-out, keeper punch clear,
  3-frame shoulder charge, trapping a hard pass, jump up/down with a landing crouch, skid on sharp turns,
  a front-facing frame when turning round, dribble touches in step with the stride.
- Reactions: 2-frame hit reaction, sit up / kneel / rise after a knockdown, tired players rest hands on knees and
  sweat, blinking, keeper bouncing on his toes. The side that concedes puts hands on heads or kneels (the keeper
  slumps); winners celebrate at full time, and both captains appear on the result screen.
- Match flow: players jog back for the kickoff after a goal and walk off at half time; shots can come back off the
  post or bar; the crowd wears team colours, jumps with confetti on goals and stands up for cut-ins.
- Pose gallery: `#scene=gallery`.

## Teams and ratings
- Sixteen teams: Japan, Turkey, England, Argentina, Brazil, France, Italy, Spain, Morocco, Egypt, Iran, Germany, Greece, Portugal, the USA and Mexico, with FM27 data from player
  pages saved into `team manual scrap/<Country>/` (kept out of git). `python tools/build_squads.py` rebuilds them.
- Every player has an overall rating (0-100, weighted by position). Team select shows each team's overall,
  attack, defence and speed; the substitutions screen shows every player's rating and both teams' strength.
- During matches player names are shown in mixed case ("Kane", "Mbappé") in a slightly smaller font.

## Squads and player looks
- **Title > SQUADS** shows every team as player cards (6 per page): a big, detailed figure of each player with
  their name underneath, and a badge with their overall rating (0-100) and position. Left/Right changes the page,
  Up/Down changes the team.
- **S / OK** switches to the **stats table**: the whole squad on one screen with position, overall, speed, shooting,
  tackling, passing, strength, stamina and special shot. Left/Right picks the column to sort by (best first). A yellow
  bar marks the starting six, and the best outfield value in each column is highlighted. A (or BACK) returns to the title.
- Every player has their own look (haircut, hair colour, beard, expression, wristband) set in the `look` field of
  `js/data/teams.js`, and kits have extras: Turkey's white chest band with the crescent and star, Japan's
  roundel badge, striped shorts and socks. The same heads and kits are used in matches and in the special-shot
  cut-in (drawn there at higher detail). See the comment at the top of `teams.js` for the options.
- When two teams' shirts look alike, the away side wears its `away` kit (if the team has one).

## Developer shortcuts (add to the URL)
- `#watch&home=ENG&away=TUR` watches a chosen pairing. `#scene=roster&team=TUR&page=1` opens the squad cards; `#scene=squad` shows every in-game sprite.
- `index.html#watch`: jump straight into a CPU vs CPU match
- `index.html#play`: jump straight into a 1P match (Japan vs Turkey)
- `index.html#selftest&n=4`: simulate 4 full matches without graphics and print statistics
- `index.html#scene=gallery`: sprite gallery showing every pose
- `index.html#special=COMET`: fire one special shot to preview its animation (any id from `specials.js`)
- F2 during play: debug overlay (player states, FPS)

## v1.2 changes (from the game-consult list)
- **Sending a teammate in**: when the opponent with the ball is far away, A / S send your nearest teammate to slide-tackle
  or charge him. He can refuse.
- **Hit-stop and knockback**: hits freeze the action for a moment, the victim flashes white, and knocked-down players tumble
  through the air before landing, with dizzy stars while they are down.
- **Keeper vs super shot duel**: instead of a hidden dice roll, the keeper gets a hand to the shot and is pushed back towards
  his line. Usually the shot wins and blows him into the net. Strong keepers sometimes stop it on the line and the ball pops loose.
- **Specials are the main way to score**: the CPU uses them more often, and keepers save more ordinary shots
  (self-test: about 5-6 goals per match, roughly 60% from specials).
- **Chunkier big-head characters** (original designs) with bold outlines, bigger eyes, X-eyes when knocked out and a punchier run.
- Developer page `#scene=squad` shows every player's sprite.

### More from the second game-consult review
- **Special-shot timing**: the special only comes off near the **top of the jump** (a "ting!" and sparkle tell you when).
  Press D too early or too late and you get a scuffed "MISTIMED" volley.
- **Running jump**: hold W and press E for a higher, longer jump that clears slide tackles.
- **Shoulder jump**: press E again in the air while above a teammate to spring off his shoulders. You go
  about twice as high, which is perfect for a special shot.
- **Keepers punch** high balls and crosses clear, and sometimes uppercut an attacker standing too close.
- **Tournament (SKL CUP)**: START GAME asks TOURNAMENT or SINGLE MATCH. In a tournament you pick only your team;
  15 rivals are drawn at random from the other teams into a 16-team knockout bracket (round of 16, quarter-finals,
  semi-finals, final), your team in the top-left slot. The bracket is two-sided: the round of 16 and quarter-finals on each
  side, both semi-finals in the middle under the trophy, the final below them; a cyan P marks a win on penalties. START MATCH lets you play (1 PLAYER VS CPU, with the lineup screen) or watch (CPU VS CPU) your match; every other
  match is played out by the real match engine in the background ("RESULTS COMING IN..."). Draws go to penalties. Pitch and
  weather are random per match (grass and clear weather the most likely). Knocked out? CONTINUE plays the remaining rounds
  until a champion is crowned. The bracket shows each country's flag. TOP SCORERS lists the cup's 10 best scorers over
  every match (yours and the simulated ones; own goals don't count). Dev: `#scene=tournament&tteam=JPN&tround=0..4`
  (rounds already played), add `&tview=scorers` for the scorers page.
- **Penalty shootout** for draws: best of 5, then sudden death. Every kick goes at the left goal. The ball starts in the
  middle of the left half and the kicker has 9 seconds to dribble in and shoot. A set keeper stops 30-40% of super shots
  here (20-30% in open play). Dev: `#watch&shootout` goes straight to a shootout.
  When you defend, you control the keeper (arrows move, A / S / D dive).
- **Torn net**: super goals rip a hole in the net and the ball flies out the back. Each team has its own goal
  celebration (Japan: backflip, Turkey: knee slide); teammates run over and pile on.
- **Difficulty** (title screen, LEVEL): EASY (the CPU never uses special shots), NORMAL, HARD.
- **Play styles**: CPU players have a style from their traits (pass first, shoot on sight or free) that changes how
  they play with the ball. Your own team has none to set: you control whoever has the ball.
- **Lineup screen**: opens with START MATCH selected, so OK starts the match straight away. Each row shows the
  player's overall rating (0-100), and so does his stats card.
- **Match conditions** (after choosing teams):
  - Pitch: GRASS / BEACH SAND (slow, the ball stops quickly) / STREET COURT (fast, lively bounce, hard falls).
  - Weather: CLEAR / RAIN (puddles slow players and stop the ball; lightning) / WIND (high balls drift) /
    STORM (rain + wind) / RANDOM. Lightning (rain and storm) strikes near the ball every 15-30 s of play after a
    "LIGHTNING! RUN!" warning with a dashed danger ring: it knocks out everyone within 72 px, and anyone standing in
    a puddle anywhere on the pitch (jump to stay safe).
- Readability: notices have a dark backing, an arrow shows where your player is when he's off-screen, and a buzz
  tells you when an order is ignored because you pressed it too soon after the last one.

### Gamepad
- A gamepad works too (either pad): A shoot, B jump, X short pass, Y long pass, RB run, LB switch player, Start pause.
- In a shootout you control your own kicker and keeper.

Developer extras: `#watch&halfSeconds=5` (short halves, to force a shootout), `&weather=STORM&pitch=SAND`,
`&boltTest` (early lightning), `#selftest&n=6&diff=HARD`, `#press=ArrowDown,ArrowRight` (simulated key taps).
