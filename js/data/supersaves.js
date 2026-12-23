// Keeper SUPER SAVES: a keeper can stop a special shot with his own signature move (at most
// SKL.MAX_SUPER_SAVES per keeper's team per match). Each move has:
//   kind   - how he gets there and what happens to the ball:
//            grip (leap + catch, skids back), fists (jump + double punch up), scissor (overhead clearance),
//            cyclone (spinning swat out wide), wall (plants, shield stops the ball dead), glide (slow-motion
//            full-stretch dive, fingertips it wide), header (head-first launch, heads it clear),
//            blink (vanishes, reappears in the ball's path and catches it)
//   fx     - the look of the effects: flame, water, wind, sparks, leaf, steel, bolt, smoke, star, lava, cape, gold, sun, shamseh, oak, meander, azulejo, spangled, sunstone
//   color / color2 - effect colours
//   variant - the second keeper of each kind moves differently: pounce (low dive, rolls with it),
//            heel (spinning heel kick on the ground), rebound (gate bounces it back out), lance (shoulder-first
//            charge with a lance of light), giant (grows huge, then punches), double (two flips before the
//            scissor), matador (side-steps, the cape turns it wide), clones (shadow copies, the real one catches)
// All names are original.
(function () {
  SKL.MAX_SUPER_SAVES = 2;

  SKL.SUPER_SAVES = {
    RISING_GRIP:   { name: 'RISING SUN GRIP',   kind: 'grip',    fx: 'flame', color: '#ff5030', color2: '#fff0c0' },
    TIDE_WALL:     { name: 'TIDAL WALL',        kind: 'wall',    fx: 'water', color: '#40a0ff', color2: '#d0f0ff' },
    CRESCENT_SPIN: { name: 'CRESCENT CYCLONE',  kind: 'cyclone', fx: 'wind',  color: '#ff4050', color2: '#ffffff' },
    ANVIL_FISTS:   { name: 'ANVIL FISTS',       kind: 'fists',   fx: 'sparks', color: '#ff9020', color2: '#fff060' },
    LION_GLIDE:    { name: 'LION LEAP',         kind: 'glide',   fx: 'gold',  color: '#ffc830', color2: '#fff4c0' },
    IRON_GATE:     { name: 'IRON GATE',         kind: 'wall',    fx: 'steel', color: '#a0b0c8', color2: '#ffffff', variant: 'rebound' },
    TANGO_SCISSOR: { name: 'TANGO SCISSORS',    kind: 'scissor', fx: 'star',  color: '#80c8ff', color2: '#ffe060' },
    PAMPAS_BLINK:  { name: 'PAMPAS BLINK',      kind: 'blink',   fx: 'smoke', color: '#b070ff', color2: '#f0e0ff' },
    JAGUAR_GRIP:   { name: 'JAGUAR GRIP',       kind: 'grip',    fx: 'leaf',  color: '#30c060', color2: '#f8e040', variant: 'pounce' },
    SAMBA_SPIN:    { name: 'SAMBA CYCLONE',     kind: 'cyclone', fx: 'leaf',  color: '#f8e040', color2: '#30c060', variant: 'heel' },
    THUNDER_HEAD:  { name: 'THUNDER HEAD',      kind: 'header',  fx: 'bolt',  color: '#60c0ff', color2: '#ffffff' },
    KNIGHT_LANCE:  { name: 'KNIGHT LANCE',      kind: 'header',  fx: 'steel', color: '#c0c8e0', color2: '#4060c0', variant: 'lance' },
    GIANT_FISTS:   { name: 'GIANT FISTS',       kind: 'fists',   fx: 'water', color: '#3080ff', color2: '#c0e0ff', variant: 'giant' },
    LAVA_SCISSOR:  { name: 'VOLCANO SCISSORS',  kind: 'scissor', fx: 'lava',  color: '#ff6020', color2: '#ffd040', variant: 'double' },
    CAPE_GLIDE:    { name: 'MATADOR GLIDE',     kind: 'glide',   fx: 'cape',  color: '#e02030', color2: '#ffd040', variant: 'matador' },
    SHADOW_BLINK:  { name: 'SHADOW STEP',       kind: 'blink',   fx: 'smoke', color: '#404060', color2: '#a0a0ff', variant: 'clones' },
    ATLAS_WALL:    { name: 'ATLAS WALL',        kind: 'wall',    fx: 'gold',  color: '#9a122a', color2: '#ffd060' },
    SAHARA_SPIN:   { name: 'SAHARA WHIRL',      kind: 'cyclone', fx: 'wind',  color: '#e0a848', color2: '#1e8a46' },
    WINGED_SUN:    { name: 'WINGED SUN',        kind: 'glide',   fx: 'sun',   color: '#f0b828', color2: '#20b0b8' },
    SPHINX_GUARD:  { name: 'SPHINX GUARD',      kind: 'wall',    fx: 'sun',   color: '#e0c070', color2: '#2858c8', variant: 'rebound' },
    SHAMSEH_GRIP:  { name: 'SHAMSEH GRIP',      kind: 'grip',    fx: 'shamseh', color: '#e8b830', color2: '#30b8c0' },
    ZAGROS_FISTS:  { name: 'ZAGROS FISTS',      kind: 'fists',   fx: 'shamseh', color: '#30b8c0', color2: '#c02040', variant: 'giant' },
    RHINEGOLD_GLIDE: { name: 'RHINEGOLD GLIDE',  kind: 'glide',   fx: 'oak',   color: '#ffce00', color2: '#3a9a40' },
    BLACKFOREST_WALL: { name: 'BLACK FOREST WALL', kind: 'wall',  fx: 'oak',   color: '#70d070', color2: '#dd0000' },
    OLYMPIAN_GRIP: { name: 'OLYMPIAN LEAP',     kind: 'grip',    fx: 'meander', color: '#ffffff', color2: '#1460c0' },
    POSEIDON_FISTS: { name: 'POSEIDON FISTS',   kind: 'fists',   fx: 'meander', color: '#60c8f0', color2: '#0c3c80' },
    CARAVEL_GLIDE: { name: 'CARAVEL GLIDE',     kind: 'glide',   fx: 'azulejo', color: '#ffd040', color2: '#2850c0' },
    ARMILLARY_WALL: { name: 'ARMILLARY WALL',   kind: 'wall',    fx: 'azulejo', color: '#60a0ff', color2: '#e8b830' },
    LIBERTY_GRIP: { name: 'LIBERTY GRIP',       kind: 'grip',    fx: 'spangled', color: '#ffffff', color2: '#c8102e' },
    STRIPES_WALL: { name: 'STARS AND STRIPES',  kind: 'wall',    fx: 'spangled', color: '#ff5060', color2: '#1c2c6c' },
    SUNSTONE_GRIP: { name: 'SUN STONE GRIP',    kind: 'grip',    fx: 'sunstone', color: '#ffd040', color2: '#30b080' },
    SERPENT_WALL: { name: 'FEATHERED SERPENT', kind: 'wall',    fx: 'sunstone', color: '#50e0a0', color2: '#e04030' }
  };

  // every keeper in the squads has his own move
  SKL.KEEPER_SAVE = {
    'Zion Suzuki': 'RISING_GRIP', 'Kosei Tani': 'TIDE_WALL',
    'U\u011furcan \u00c7ak\u0131r': 'CRESCENT_SPIN', 'Berke \u00d6zer': 'ANVIL_FISTS',
    'Jordan Pickford': 'LION_GLIDE', 'Dean Henderson': 'IRON_GATE',
    'Emiliano Mart\u00ednez': 'TANGO_SCISSOR', 'Juan Musso': 'PAMPAS_BLINK',
    'Alisson': 'JAGUAR_GRIP', 'Ederson': 'SAMBA_SPIN',
    'Mike Maignan': 'THUNDER_HEAD', 'Lucas Chevalier': 'KNIGHT_LANCE',
    'Gianluigi Donnarumma': 'GIANT_FISTS', 'Marco Carnesecchi': 'LAVA_SCISSOR',
    'David Raya': 'CAPE_GLIDE', 'Unai Sim\u00f3n': 'SHADOW_BLINK',
    'Yassine Bounou': 'ATLAS_WALL', 'Alaa Bellaarouch': 'SAHARA_SPIN',
    'Mohamed El Shenawy': 'WINGED_SUN', 'Oufa Shobeir': 'SPHINX_GUARD',
    'Alireza Beiranvand': 'SHAMSEH_GRIP', 'Payam Niazmand': 'ZAGROS_FISTS',
    'Marc-Andr\u00e9 ter Stegen': 'RHINEGOLD_GLIDE', 'Oliver Baumann': 'BLACKFOREST_WALL',
    'Christos Mandas': 'OLYMPIAN_GRIP', 'Odysseas Vlachodimos': 'POSEIDON_FISTS',
    'Rui Silva': 'CARAVEL_GLIDE', 'Diogo Costa': 'ARMILLARY_WALL',
    'Matt Freese': 'LIBERTY_GRIP', 'Matt Turner': 'STRIPES_WALL',
    'Luis Malag\u00f3n': 'SUNSTONE_GRIP', 'Ra\u00fal Rangel': 'SERPENT_WALL'
  };

  // the move for a keeper (outfield players in goal or new keepers get one from their name)
  SKL.superSaveFor = function (pd) {
    var id = SKL.KEEPER_SAVE[pd.name];
    if (!id) {
      var ids = Object.keys(SKL.SUPER_SAVES), h = 0;
      for (var i = 0; i < pd.name.length; i++) h = (h * 31 + pd.name.charCodeAt(i)) >>> 0;
      id = ids[h % ids.length];
    }
    var d = SKL.SUPER_SAVES[id];
    d.id = id;
    return d;
  };
})();
