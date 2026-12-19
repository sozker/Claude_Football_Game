// TEAM DATA ---------------------------------------------------------------
// To add a team: copy one block below, give it a new id, kit colours and 12 players
// (at least 2 goalkeepers recommended). The game picks it up automatically.
// Rosters are based on recent national-team squads – edit freely as squads change.
//
// stats (1-16): speed, shoot (shot power), tackle, pass, strength, stamina
// traits (1-16): obey (follows captain's orders), aggro (tackles/punches often),
//                selfish (shoots/dribbles instead of passing)
// special: an id from js/data/specials.js
// default: true = in the default starting six (order: GK, DF, DF, MF, FW, FW)
// look (optional, appearance only): { style, hair, side, skin, beard, expr, wrist }
//   style: buzz | short | quiff | swept | wavy | curly | curlytop | spiky | fringe | long | bald
//   hair/side/skin: '#rrggbb' (side = faded sides for curlytop), beard: stubble | short | full | goatee
//   expr: calm | fierce | grit | grin | shout,  wrist: true = white wristband
//   Without 'look' the game picks hair and skin from the team lists below.
// kit extras (optional): band (chest band colour), emblem ('crescent' | 'disc'), emblemColor,
//   stripe (shorts side stripe), sockBand, cuff (sleeve trim), away: { ...second kit for clashes }
// ------------------------------------------------------------------------
SKL.TEAMS = [
  {
    id: 'JPN', name: 'JAPAN', shortName: 'JPN',
    kit: { shirt: '#1c3fa8', shirtDark: '#122a74', shorts: '#f4f4f4', socks: '#1c3fa8',
           gkShirt: '#f2d22e', gkDark: '#b89a10', number: '#ffffff', hud: '#7fa0ff',
           emblem: 'disc', emblemColor: '#d8202a', cuff: '#ffffff', stripe: '#1c3fa8', sockBand: '#ffffff' },
    skin: ['#f2c79b', '#e8b888', '#f6d0a8'],
    hair: ['#1a1410', '#2a1e14', '#121212'],
    defaultFormation: '2-1-2',
    celebration: 'backflip',      // goal celebration: backflip | kneeslide | airplane
    players: [
      { name: 'Zion Suzuki',       short: 'SUZUKI',    num: 1,  pos: 'GK', stats: { speed: 10, shoot: 12, tackle: 11, pass: 11, strength: 12, stamina: 9 }, traits: { obey: 9, aggro: 8, selfish: 6 }, special: 'CANNON', default: true,
        look: { style: 'buzz', hair: '#141018', skin: '#8a5a3c', expr: 'fierce' } },
      { name: 'Ko Itakura',        short: 'ITAKURA',   num: 4,  pos: 'DF', stats: { speed: 9,  shoot: 9,  tackle: 14, pass: 11, strength: 13, stamina: 12 }, traits: { obey: 14, aggro: 9,  selfish: 4 },  special: 'HOP',     default: true,
        look: { style: 'short', hair: '#141018', expr: 'calm' } },
      { name: 'Takehiro Tomiyasu', short: 'TOMIYASU',  num: 22, pos: 'DF', stats: { speed: 11, shoot: 9,  tackle: 14, pass: 10, strength: 13, stamina: 10 }, traits: { obey: 13, aggro: 10, selfish: 4 },  special: 'DRILL',   default: true,
        look: { style: 'quiff', hair: '#141018', expr: 'fierce' } },
      { name: 'Wataru Endo',       short: 'ENDO',      num: 6,  pos: 'MF', stats: { speed: 10, shoot: 5, tackle: 12, pass: 11, strength: 10, stamina: 14 }, traits: { obey: 15, aggro: 13, selfish: 2 }, special: 'CANNON', default: true, captain: true,
        look: { style: 'short', hair: '#1a1414', beard: 'stubble', expr: 'grit', wrist: true } },
      { name: 'Takefusa Kubo',     short: 'KUBO',      num: 20, pos: 'FW', stats: { speed: 11, shoot: 11, tackle: 4, pass: 13, strength: 9, stamina: 10 }, traits: { obey: 12, aggro: 7, selfish: 8 }, special: 'BANANA', default: true,
        look: { style: 'fringe', hair: '#1a1210', expr: 'grin' } },
      { name: 'Kaoru Mitoma',      short: 'MITOMA',    num: 7,  pos: 'FW', stats: { speed: 14, shoot: 11, tackle: 5, pass: 11, strength: 7, stamina: 12 }, traits: { obey: 11, aggro: 6, selfish: 8 }, special: 'ZIGZAG', default: true,
        look: { style: 'swept', hair: '#141018', expr: 'calm' } },
      { name: 'Keisuke Osako',     short: 'OSAKO',     num: 12, pos: 'GK', stats: { speed: 9, shoot: 13, tackle: 13, pass: 10, strength: 10, stamina: 9 }, traits: { obey: 9, aggro: 8, selfish: 5 }, special: 'HOP',
        look: { style: 'short', hair: '#141018', expr: 'calm' } },
      { name: 'Hiroki Ito',        short: 'H.ITO',     num: 21, pos: 'DF', stats: { speed: 10, shoot: 11, tackle: 13, pass: 12, strength: 12, stamina: 12 }, traits: { obey: 13, aggro: 9,  selfish: 5 },  special: 'COMET',
        look: { style: 'spiky', hair: '#141018', expr: 'fierce' } },
      { name: 'Daichi Kamada',     short: 'KAMADA',    num: 15, pos: 'MF', stats: { speed: 10, shoot: 10, tackle: 9, pass: 11, strength: 8, stamina: 11 }, traits: { obey: 11, aggro: 9, selfish: 8 }, special: 'SPLIT',
        look: { style: 'wavy', hair: '#3a2a20', expr: 'calm' } },
      { name: 'Ao Tanaka',         short: 'TANAKA',    num: 17, pos: 'MF', stats: { speed: 10, shoot: 12, tackle: 12, pass: 12, strength: 11, stamina: 14 }, traits: { obey: 12, aggro: 10, selfish: 7 },  special: 'PHOENIX',
        look: { style: 'buzz', hair: '#141018', expr: 'grit' } },
      { name: 'Ritsu Doan',        short: 'DOAN',      num: 10, pos: 'FW', stats: { speed: 12, shoot: 11, tackle: 8, pass: 11, strength: 9, stamina: 12 }, traits: { obey: 13, aggro: 9, selfish: 8 }, special: 'VANISH',
        look: { style: 'spiky', hair: '#5a3a22', expr: 'grin' } },
      { name: 'Ayase Ueda',        short: 'UEDA',      num: 18, pos: 'FW', stats: { speed: 11, shoot: 15, tackle: 8,  pass: 9,  strength: 13, stamina: 11 }, traits: { obey: 11, aggro: 9,  selfish: 14 }, special: 'COMET',
        look: { style: 'quiff', hair: '#141018', expr: 'fierce' } }
    ]
  },
  {
    id: 'TUR', name: 'TURKEY', shortName: 'TUR',
    kit: { shirt: '#d8202a', shirtDark: '#951018', shorts: '#f4f4f4', socks: '#d8202a',
           gkShirt: '#28c050', gkDark: '#178030', number: '#ffffff', hud: '#ff6a6a',
           band: '#ffffff', emblem: 'crescent', emblemColor: '#d8202a', stripe: '#d8202a', sockBand: '#ffffff' },
    skin: ['#e6b88c', '#d9a77a', '#f0c49c'],
    hair: ['#1a1410', '#3a2618', '#121212'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',
    players: [
      { name: 'U\u011Furcan \u00C7ak\u0131r',      short: '\u00C7AKIR',     num: 1,  pos: 'GK', stats: { speed: 7,  shoot: 9,  tackle: 13, pass: 9,  strength: 13, stamina: 11 }, traits: { obey: 13, aggro: 7,  selfish: 4 },  special: 'CANNON',  default: true,
        look: { style: 'short', hair: '#1e1410', beard: 'full', expr: 'fierce' } },
      { name: 'Merih Demiral',          short: 'DEMIRAL',   num: 3,  pos: 'DF', stats: { speed: 10, shoot: 5, tackle: 13, pass: 7, strength: 13, stamina: 10 }, traits: { obey: 13, aggro: 16, selfish: 4 }, special: 'CANNON', default: true,
        look: { style: 'buzz', hair: '#1e1410', beard: 'short', expr: 'grit', wrist: true } },
      { name: 'Ferdi Kad\u0131o\u011Flu',       short: 'KADIO\u011ELU',  num: 20, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 8, pass: 11, strength: 8, stamina: 13 }, traits: { obey: 11, aggro: 9, selfish: 8 }, special: 'ZIGZAG', default: true,
        look: { style: 'curly', hair: '#4a2c18', beard: 'stubble', expr: 'grin' } },
      { name: 'Hakan \u00C7alhano\u011Flu',     short: '\u00C7ALHANO\u011ELU', num: 10, pos: 'MF', stats: { speed: 9, shoot: 12, tackle: 9, pass: 15, strength: 7, stamina: 11 }, traits: { obey: 12, aggro: 9, selfish: 8 }, special: 'BANANA', default: true, captain: true,
        look: { style: 'swept', hair: '#2a1a12', beard: 'full', expr: 'calm' } },
      { name: 'Arda G\u00FCler',           short: 'G\u00DCLER',     num: 8,  pos: 'FW', stats: { speed: 12, shoot: 15, tackle: 7,  pass: 15, strength: 7,  stamina: 11 }, traits: { obey: 9,  aggro: 6,  selfish: 14 }, special: 'TORNADO', default: true,
        look: { style: 'wavy', hair: '#2a1a12', expr: 'calm' } },
      { name: 'Kenan Y\u0131ld\u0131z',          short: 'YILDIZ',    num: 19, pos: 'FW', stats: { speed: 14, shoot: 14, tackle: 8,  pass: 13, strength: 10, stamina: 12 }, traits: { obey: 10, aggro: 8,  selfish: 13 }, special: 'VANISH',  default: true,
        look: { style: 'quiff', hair: '#2a1a12', expr: 'grin' } },
      { name: 'Mert G\u00FCnok',           short: 'G\u00DCNOK',     num: 23, pos: 'GK', stats: { speed: 6,  shoot: 8,  tackle: 12, pass: 9,  strength: 12, stamina: 10 }, traits: { obey: 14, aggro: 6,  selfish: 4 },  special: 'HOP',
        look: { style: 'buzz', hair: '#2a1a12', beard: 'short', expr: 'calm' } },
      { name: 'Abd\u00FClkerim Bardakc\u0131',   short: 'BARDAKCI',  num: 14, pos: 'DF', stats: { speed: 9,  shoot: 10, tackle: 14, pass: 10, strength: 14, stamina: 11 }, traits: { obey: 12, aggro: 12, selfish: 5 },  special: 'DRILL',
        look: { style: 'quiff', hair: '#1e1410', beard: 'short', expr: 'fierce' } },
      { name: 'Zeki \u00C7elik',           short: '\u00C7ELIK',     num: 2,  pos: 'DF', stats: { speed: 12, shoot: 7, tackle: 12, pass: 8, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 10, selfish: 6 }, special: 'HOP',
        look: { style: 'short', hair: '#1e1410', beard: 'short', expr: 'fierce' } },
      { name: 'Orkun K\u00F6k\u00E7\u00FC',          short: 'K\u00D6K\u00C7\u00DC',     num: 6,  pos: 'MF', stats: { speed: 10, shoot: 11, tackle: 5, pass: 14, strength: 10, stamina: 10 }, traits: { obey: 11, aggro: 12, selfish: 8 }, special: 'SPLIT',
        look: { style: 'wavy', hair: '#1e1410', beard: 'full', expr: 'fierce' } },
      { name: '\u0130smail Y\u00FCksek',         short: 'Y\u00DCKSEK',    num: 16, pos: 'MF', stats: { speed: 8, shoot: 8, tackle: 12, pass: 10, strength: 10, stamina: 11 }, traits: { obey: 15, aggro: 14, selfish: 5 }, special: 'PHOENIX',
        look: { style: 'curlytop', hair: '#c49a50', side: '#3a2818', beard: 'stubble', expr: 'shout' } },
      { name: 'Kerem Akt\u00FCrko\u011Flu',      short: 'AKT\u00DCRKO\u011ELU', num: 7, pos: 'FW', stats: { speed: 15, shoot: 13, tackle: 8,  pass: 11, strength: 8,  stamina: 12 }, traits: { obey: 11, aggro: 8,  selfish: 12 }, special: 'COMET',
        look: { style: 'buzz', hair: '#1e1410', beard: 'stubble', expr: 'grin' } }
    ]
  }
];

SKL.teamById = function (id) {
  for (var i = 0; i < SKL.TEAMS.length; i++) if (SKL.TEAMS[i].id === id) return SKL.TEAMS[i];
  return null;
};

// Formations: slot positions for the 5 outfield players.
// fx: 0 = own goal line, 1 = opponent goal line. fy: 0 = far touchline, 1 = near touchline.
SKL.FORMATIONS = {
  '2-1-2': [
    { role: 'DF', fx: 0.20, fy: 0.28 }, { role: 'DF', fx: 0.20, fy: 0.72 },
    { role: 'MF', fx: 0.42, fy: 0.50 },
    { role: 'FW', fx: 0.64, fy: 0.25 }, { role: 'FW', fx: 0.64, fy: 0.75 }
  ],
  '2-2-1': [
    { role: 'DF', fx: 0.20, fy: 0.28 }, { role: 'DF', fx: 0.20, fy: 0.72 },
    { role: 'MF', fx: 0.42, fy: 0.25 }, { role: 'MF', fx: 0.42, fy: 0.75 },
    { role: 'FW', fx: 0.66, fy: 0.50 }
  ],
  '1-2-2': [
    { role: 'DF', fx: 0.20, fy: 0.50 },
    { role: 'MF', fx: 0.40, fy: 0.22 }, { role: 'MF', fx: 0.40, fy: 0.78 },
    { role: 'FW', fx: 0.64, fy: 0.28 }, { role: 'FW', fx: 0.64, fy: 0.72 }
  ]
};
SKL.FORMATION_NAMES = ['2-1-2', '2-2-1', '1-2-2'];
