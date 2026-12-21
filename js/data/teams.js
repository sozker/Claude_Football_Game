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
//   stripe (shorts side stripe), sockBand, cuff (sleeve trim), away: { ...second kit: the away side always wears its light away kit }
// ------------------------------------------------------------------------
SKL.TEAMS = [
  {
    id: 'JPN', name: 'JAPAN', shortName: 'JPN',
    kit: { shirt: '#162456', shirtDark: '#0e1635', shorts: '#101b40', socks: '#162456',
           gkShirt: '#f07a1a', gkDark: '#9e5111', number: '#ffffff', hud: '#7f87a2',
           emblem: 'disc', emblemColor: '#d8202a', cuff: '#d8202a', stripe: '#d8202a', sockBand: '#d8202a' },
    away: { shirt: '#f5eef0', shirtDark: '#c4bec0', shorts: '#e6e0e2', socks: '#f5eef0',
            gkShirt: '#f07a1a', gkDark: '#9e5111', number: '#162456', hud: '#d4d0d9',
            emblem: 'disc', emblemColor: '#d8202a', cuff: '#162456', stripe: '#162456', sockBand: '#162456' },
    skin: ['#f2c79b', '#e8b888', '#f6d0a8'],
    hair: ['#1a1410', '#2a1e14', '#121212'],
    defaultFormation: '2-1-2',
    celebration: 'backflip',      // goal celebration: backflip | kneeslide | airplane
    players: [
      { name: 'Kosei Tani', short: 'TANI', num: 12, pos: 'GK', stats: { speed: 8, shoot: 12, tackle: 13, pass: 11, strength: 10, stamina: 11 }, traits: { obey: 11, aggro: 9, selfish: 4 }, special: '-', default: true,
        look: { style: 'fringe', hair: '#141018', skin: '#ecc6a6', face: {'eye': 0.92, 'chin': 0.2}, expr: 'smile' } },
      { name: 'Hiroki Ito', short: 'H.ITO', num: 21, pos: 'DF', stats: { speed: 11, shoot: 6, tackle: 11, pass: 12, strength: 11, stamina: 10 }, traits: { obey: 12, aggro: 10, selfish: 6 }, special: 'COMET', default: true,
        look: { style: 'sidepart', hair: '#141018', skin: '#e8c0a0', face: {'chin': 0.3, 'eye': 0.9}, beardX: [[3.7, 6.7, 4.3, 7.0, 0.55]], expr: 'calm' } },
      { name: 'Takehiro Tomiyasu', short: 'TOMIYASU', num: 22, pos: 'DF', stats: { speed: 11, shoot: 7, tackle: 12, pass: 11, strength: 10, stamina: 9 }, traits: { obey: 12, aggro: 11, selfish: 7 }, special: 'DRILL', default: true,
        look: { style: 'wavy', hair: '#141018', skin: '#e4b894', face: {'chin': 0.35, 'eye': 0.92}, expr: 'calm' } },
      { name: 'Takefusa Kubo', short: 'KUBO', num: 20, pos: 'MF', stats: { speed: 11, shoot: 11, tackle: 4, pass: 13, strength: 9, stamina: 10 }, traits: { obey: 12, aggro: 7, selfish: 8 }, special: 'KITSUNE', default: true, captain: true,
        look: { style: 'longwavy', hair: '#8a6440', skin: '#e8c0a0', beard: 'stubble', face: {'eye': 0.95, 'stub': 0.18}, expr: 'calm' } },
      { name: 'Kaoru Mitoma', short: 'MITOMA', num: 7, pos: 'FW', stats: { speed: 14, shoot: 11, tackle: 5, pass: 11, strength: 7, stamina: 12 }, traits: { obey: 11, aggro: 6, selfish: 8 }, special: 'KATANA', default: true,
        look: { style: 'sidepart', hair: '#141018', skin: '#e0b08a', face: {'eye': 0.92, 'jaw': 0.98}, expr: 'smile' } },
      { name: 'Ayase Ueda', short: 'UEDA', num: 18, pos: 'FW', stats: { speed: 11, shoot: 11, tackle: 3, pass: 9, strength: 11, stamina: 12 }, traits: { obey: 13, aggro: 12, selfish: 8 }, special: 'KOI', default: true,
        look: { style: 'fringe', hair: '#141018', skin: '#e8c0a0', face: {'eye': 0.92}, hairX: [[-6.0, -2.5, -7.0, 3.0, 2.2], [5.6, -5.5, 6.6, -2.6, 1.6]], expr: 'smile' } },
      { name: 'Zion Suzuki', short: 'SUZUKI', num: 1, pos: 'GK', stats: { speed: 10, shoot: 12, tackle: 11, pass: 12, strength: 12, stamina: 9 }, traits: { obey: 9, aggro: 8, selfish: 6 }, special: '-',
        look: { style: 'curlytop', hair: '#141010', side: '#141010', skin: '#4a2c1c', face: {'jaw': 1.1, 'head': 1.03, 'nose': 1.1}, expr: 'calm' } },
      { name: 'Tsuyoshi Watanabe', short: 'WATANABE', num: 4, pos: 'DF', stats: { speed: 11, shoot: 7, tackle: 11, pass: 8, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 11, selfish: 5 }, special: 'ZIGZAG',
        look: { style: 'short', hair: '#141018', skin: '#e4b894', face: {'jaw': 1.08, 'eye': 0.9}, expr: 'smile' } },
      { name: 'Gotoku Sakai', short: 'SAKAI', num: 2, pos: 'DF', stats: { speed: 13, shoot: 7, tackle: 10, pass: 9, strength: 7, stamina: 11 }, traits: { obey: 10, aggro: 8, selfish: 6 }, special: 'HOP',
        look: { style: 'sidepart', hair: '#5a3a22', skin: '#e8c0a0', face: {'chin': 0.45, 'jaw': 0.95, 'eye': 0.92}, hairX: [[-5.6, -3.5, -6.8, 2.0, 2.0]], expr: 'calm' } },
      { name: 'Kaishu Sano', short: 'SANO', num: 13, pos: 'MF', stats: { speed: 11, shoot: 8, tackle: 12, pass: 10, strength: 11, stamina: 15 }, traits: { obey: 15, aggro: 13, selfish: 5 }, special: 'PHOENIX',
        look: { style: 'fringe', hair: '#4a3020', skin: '#e4b894', face: {'eye': 0.92, 'jaw': 1.02}, expr: 'calm' } },
      { name: 'Daichi Kamada', short: 'KAMADA', num: 15, pos: 'MF', stats: { speed: 10, shoot: 10, tackle: 9, pass: 11, strength: 9, stamina: 12 }, traits: { obey: 11, aggro: 9, selfish: 8 }, special: 'SPLIT',
        look: { style: 'sidepart', hair: '#5a3a22', skin: '#e8c0a0', face: {'eye': 0.92, 'jaw': 1.0}, expr: 'smile' } },
      { name: 'Ritsu Doan', short: 'DOAN', num: 10, pos: 'FW', stats: { speed: 10, shoot: 11, tackle: 8, pass: 11, strength: 9, stamina: 12 }, traits: { obey: 12, aggro: 10, selfish: 8 }, special: 'SHURIKEN',
        look: { style: 'fade', hair: '#a07a48', skin: '#e4b894', face: {'jaw': 1.05, 'eye': 0.92}, expr: 'calm' } }
    ]
  },
  {
    id: 'TUR', name: 'TURKEY', shortName: 'TUR',
    kit: { shirt: '#cc1624', shirtDark: '#7e0e16', shorts: '#97101b', socks: '#cc1624',
           gkShirt: '#7a3cc8', gkDark: '#512884', number: '#ffffff', hud: '#e37f87',
           band: '#f8f8f8', emblem: 'crescent', emblemColor: '#cc1624', stripe: '#cc1624', sockBand: '#f8f8f8' },
    away: { shirt: '#f8f8f8', shirtDark: '#c6c6c6', shorts: '#e9e9e9', socks: '#f8f8f8',
            gkShirt: '#7a3cc8', gkDark: '#512884', number: '#cc1624', hud: '#f1d6d8',
            emblem: 'crescent', emblemColor: '#cc1624', cuff: '#cc1624', stripe: '#cc1624', sockBand: '#cc1624' },
    skin: ['#e6b88c', '#d9a77a', '#f0c49c'],
    hair: ['#1a1410', '#3a2618', '#121212'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',
    players: [
      { name: 'U\u011furcan \u00c7ak\u0131r', short: '\u00c7AKIR', num: 1, pos: 'GK', stats: { speed: 8, shoot: 14, tackle: 13, pass: 12, strength: 11, stamina: 11 }, traits: { obey: 11, aggro: 9, selfish: 4 }, special: '-', default: true,
        look: { style: 'fade', hair: '#1a1210', skin: '#d0a07a', beard: 'stubble', face: {'jaw': 0.92, 'chin': 0.4, 'nose': 1.15, 'stub': 0.3}, beardX: [[3.0, 4.05, 5.8, 4.05, 0.3, 'd'], [3.4, 6.9, 4.9, 7.0, 0.75, 'd']], expr: 'calm' } },
      { name: 'Zeki \u00c7elik', short: '\u00c7ELIK', num: 2, pos: 'DF', stats: { speed: 12, shoot: 7, tackle: 12, pass: 8, strength: 11, stamina: 14 }, traits: { obey: 12, aggro: 10, selfish: 6 }, special: 'HOP', default: true,
        look: { style: 'short', hair: '#141010', skin: '#c89670', beard: 'stubble', brow: 'thick', face: {'chin': 0.4, 'nose': 1.25, 'stub': 0.45}, expr: 'calm' } },
      { name: 'Abd\u00fclkerim Bardakc\u0131', short: 'BARDAKCI', num: 14, pos: 'DF', stats: { speed: 8, shoot: 7, tackle: 12, pass: 11, strength: 13, stamina: 11 }, traits: { obey: 12, aggro: 14, selfish: 7 }, special: 'DRILL', default: true,
        look: { style: 'fade', hair: '#4a3020', skin: '#dca880', beard: 'short', face: {'jaw': 1.1}, expr: 'smile' } },
      { name: 'Hakan \u00c7alhano\u011flu', short: '\u00c7ALHANO\u011eLU', num: 10, pos: 'MF', stats: { speed: 9, shoot: 13, tackle: 9, pass: 14, strength: 7, stamina: 9 }, traits: { obey: 12, aggro: 9, selfish: 8 }, special: 'BANANA', default: true, captain: true,
        look: { style: 'receding', hair: '#2a1a12', skin: '#d0a07a', beard: 'short', face: {'chin': 0.5, 'jaw': 0.95, 'nose': 1.15, 'ear': 1.15}, expr: 'smile' } },
      { name: 'Arda G\u00fcler', short: 'G\u00dcLER', num: 8, pos: 'FW', stats: { speed: 11, shoot: 13, tackle: 5, pass: 15, strength: 10, stamina: 11 }, traits: { obey: 12, aggro: 11, selfish: 8 }, special: 'WOLF', default: true,
        look: { style: 'sidepart', hair: '#4a2c18', skin: '#ecc8a8', face: {'chin': -0.2, 'nose': 0.9, 'eye': 1.05}, expr: 'smile' } },
      { name: 'Kenan Y\u0131ld\u0131z', short: 'YILDIZ', num: 19, pos: 'FW', stats: { speed: 12, shoot: 13, tackle: 4, pass: 12, strength: 9, stamina: 10 }, traits: { obey: 11, aggro: 10, selfish: 10 }, special: 'DRUM', default: true,
        look: { style: 'swept', hair: '#5a3a22', skin: '#f0d4bc', face: {'chin': 0.5, 'jaw': 0.95, 'nose': 1.1}, expr: 'calm' } },
      { name: 'Berke \u00d6zer', short: '\u00d6ZER', num: 12, pos: 'GK', stats: { speed: 7, shoot: 11, tackle: 12, pass: 11, strength: 11, stamina: 7 }, traits: { obey: 10, aggro: 10, selfish: 4 }, special: '-',
        look: { style: 'fade', hair: '#1e1410', skin: '#e4bc9c', beard: 'stubble', face: {'jaw': 0.9, 'chin': 0.5, 'nose': 1.1, 'stub': 0.15}, expr: 'calm' } },
      { name: 'Ozan Kabak', short: 'KABAK', num: 15, pos: 'DF', stats: { speed: 10, shoot: 6, tackle: 12, pass: 9, strength: 13, stamina: 8 }, traits: { obey: 11, aggro: 13, selfish: 7 }, special: 'COMET',
        look: { style: 'curlytop', hair: '#141010', side: '#1a1412', skin: '#b88058', beard: 'stubble', brow: 'thick', face: {'jaw': 1.1, 'head': 1.03, 'nose': 1.2, 'stub': 0.35}, expr: 'calm', wrist: true } },
      { name: 'Ferdi Kad\u0131o\u011flu', short: 'KADIO\u011eLU', num: 20, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 8, pass: 11, strength: 8, stamina: 13 }, traits: { obey: 12, aggro: 9, selfish: 8 }, special: 'ZIGZAG',
        look: { style: 'longwavy', hair: '#3a2418', skin: '#e4b894', beard: 'short', face: {'chin': 0.3, 'nose': 1.1}, expr: 'smile' } },
      { name: 'Orkun K\u00f6k\u00e7\u00fc', short: 'K\u00d6K\u00c7\u00dc', num: 6, pos: 'MF', stats: { speed: 10, shoot: 11, tackle: 7, pass: 14, strength: 9, stamina: 10 }, traits: { obey: 12, aggro: 12, selfish: 8 }, special: 'SPLIT',
        look: { style: 'quiff', hair: '#3a2418', skin: '#ecc6a6', beard: 'thick', beardColor: '#8a4422', brow: 'thick', face: {'jaw': 1.05}, expr: 'calm' } },
      { name: 'Yunus Akg\u00fcn', short: 'AKG\u00dcN', num: 11, pos: 'FW', stats: { speed: 12, shoot: 11, tackle: 2, pass: 11, strength: 6, stamina: 11 }, traits: { obey: 11, aggro: 8, selfish: 8 }, special: 'EYE',
        look: { style: 'fade', hair: '#6a4428', skin: '#e0b08a', beard: 'stubble', beardColor: '#7a5030', face: {'chin': 0.4, 'stub': 0.35}, expr: 'smile' } },
      { name: 'Bar\u0131\u015f Alper Y\u0131lmaz', short: 'YILMAZ', num: 21, pos: 'FW', stats: { speed: 12, shoot: 9, tackle: 5, pass: 7, strength: 12, stamina: 13 }, traits: { obey: 11, aggro: 13, selfish: 9 }, special: 'FERRY',
        look: { style: 'quiff', hair: '#5a3a22', skin: '#e0b08a', beard: 'short', expr: 'grin' } }
    ]
  },
  {
    id: 'ENG', name: 'ENGLAND', shortName: 'ENG',
    // FM27 data from player pages saved by hand (data/fm/ENG.json)
    kit: { shirt: '#b01c2e', shirtDark: '#6d111d', shorts: '#1b2a5c', socks: '#b01c2e',
           gkShirt: '#e04898', gkDark: '#943064', number: '#ffffff', hud: '#d4828c',
           emblem: 'cross', emblemColor: '#d01e2e', cuff: '#f4f4f2', stripe: '#f4f4f2', sockBand: '#f4f4f2' },
    away: { shirt: '#f4f4f2', shirtDark: '#c3c3c2', shorts: '#e5e5e3', socks: '#f4f4f2',
            gkShirt: '#e04898', gkDark: '#943064', number: '#b01c2e', hud: '#ead4d5',
            emblem: 'cross', emblemColor: '#d01e2e', cuff: '#b01c2e', stripe: '#b01c2e', sockBand: '#b01c2e' },
    skin: ['#f2cdb0', '#c98e62', '#6a4430'],
    hair: ['#5a3a22', '#141010', '#8a6a44'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',
    players: [
      { name: 'Jordan Pickford', short: 'PICKFORD', num: 1, pos: 'GK', stats: { speed: 8, shoot: 12, tackle: 13, pass: 12, strength: 12, stamina: 11 }, traits: { obey: 9, aggro: 13, selfish: 11 }, special: '-', default: true,
        look: { style: 'fade', hair: '#d8b070', skin: '#f4d0b8', expr: 'smile', face: {'jaw': 1.05, 'head': 1.02} } },
      { name: 'Marc Gu\u00e9hi', short: 'GU\u00c9HI', num: 6, pos: 'DF', stats: { speed: 12, shoot: 7, tackle: 12, pass: 11, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 9, selfish: 6 }, special: 'HOP', default: true,
        look: { style: 'buzz', hair: '#141010', skin: '#4a2c1c', expr: 'smile', face: {'jaw': 1.05} } },
      { name: 'Levi Colwill', short: 'COLWILL', num: 5, pos: 'DF', stats: { speed: 12, shoot: 4, tackle: 12, pass: 12, strength: 12, stamina: 11 }, traits: { obey: 9, aggro: 9, selfish: 7 }, special: 'DRILL', default: true,
        look: { style: 'short', hair: '#141010', skin: '#b88058', beard: 'chin', expr: 'calm', face: {'chin': 0.3} } },
      { name: 'Declan Rice', short: 'RICE', num: 4, pos: 'MF', stats: { speed: 11, shoot: 10, tackle: 13, pass: 12, strength: 12, stamina: 15 }, traits: { obey: 15, aggro: 11, selfish: 4 }, special: 'FOG', default: true,
        look: { style: 'quiff', hair: '#3a2418', skin: '#f0ccb0', expr: 'calm', face: {'chin': 0.45, 'ear': 1.1} } },
      { name: 'Harry Kane', short: 'KANE', num: 9, pos: 'FW', stats: { speed: 10, shoot: 15, tackle: 6, pass: 15, strength: 13, stamina: 13 }, traits: { obey: 13, aggro: 11, selfish: 6 }, special: 'LION', default: true, captain: true,
        look: { style: 'sidepart', hair: '#8a6440', skin: '#f0ccb0', beard: 'short', beardColor: '#8a6440', expr: 'calm', face: {'jaw': 1.05} } },
      { name: 'Bukayo Saka', short: 'SAKA', num: 7, pos: 'FW', stats: { speed: 13, shoot: 13, tackle: 7, pass: 12, strength: 11, stamina: 14 }, traits: { obey: 14, aggro: 10, selfish: 8 }, special: 'BIGBEN', default: true,
        look: { style: 'buzz', hair: '#141010', skin: '#3a2418', expr: 'calm', face: {'chin': 0.2} } },
      { name: 'Dean Henderson', short: 'HENDERSON', num: 13, pos: 'GK', stats: { speed: 10, shoot: 9, tackle: 12, pass: 10, strength: 10, stamina: 10 }, traits: { obey: 11, aggro: 12, selfish: 8 }, special: '-',
        look: { style: 'sidepart', hair: '#5a3a22', skin: '#f0ccb0', expr: 'smile', face: {'chin': 0.3} } },
      { name: 'Reece James', short: 'JAMES', num: 2, pos: 'DF', stats: { speed: 12, shoot: 10, tackle: 12, pass: 10, strength: 16, stamina: 12 }, traits: { obey: 13, aggro: 14, selfish: 7 }, special: 'CANNON',
        look: { style: 'curlytop', hair: '#141010', side: '#141010', skin: '#a8704a', beard: 'full', expr: 'calm', face: {'jaw': 1.08} } },
      { name: 'Lewis Hall', short: 'HALL', num: 3, pos: 'DF', stats: { speed: 11, shoot: 9, tackle: 11, pass: 11, strength: 11, stamina: 11 }, traits: { obey: 12, aggro: 9, selfish: 8 }, special: 'VANISH',
        look: { style: 'quiff', hair: '#d8a868', skin: '#f4d0b8', expr: 'smile', face: {'jaw': 1.0, 'chin': 0.1} } },
      { name: 'Jude Bellingham', short: 'BELLINGHAM', num: 10, pos: 'MF', stats: { speed: 12, shoot: 13, tackle: 11, pass: 14, strength: 12, stamina: 13 }, traits: { obey: 14, aggro: 14, selfish: 9 }, special: 'BANANA',
        look: { style: 'fade', hair: '#141010', skin: '#9a6440', expr: 'smile', face: {'jaw': 1.02} } },
      { name: 'Cole Palmer', short: 'PALMER', num: 20, pos: 'MF', stats: { speed: 12, shoot: 14, tackle: 5, pass: 13, strength: 7, stamina: 13 }, traits: { obey: 9, aggro: 6, selfish: 10 }, special: 'SPLIT',
        look: { style: 'quiff', hair: '#a0683a', skin: '#f0ccb0', beard: 'stubble', beardColor: '#a0683a', expr: 'calm', face: {'stub': 0.15, 'chin': 0.2} } },
      { name: 'Phil Foden', short: 'FODEN', num: 11, pos: 'FW', stats: { speed: 13, shoot: 12, tackle: 6, pass: 14, strength: 8, stamina: 11 }, traits: { obey: 12, aggro: 6, selfish: 8 }, special: 'SWORD',
        look: { style: 'curlytop', hair: '#2a1a12', side: '#2a1a12', skin: '#f0ccb0', expr: 'smile', face: {'chin': 0.1} } }
    ]
  },
  {
    id: 'ARG', name: 'ARGENTINA', shortName: 'ARG',
    kit: { shirt: '#3884d2', shirtDark: '#235282', shorts: '#1c1c28', socks: '#3884d2',
           gkShirt: '#c828c8', gkDark: '#841a84', number: '#ffffff', hud: '#92bbe6',
           emblem: 'disc', emblemColor: '#f2b810', cuff: '#ecf2f8', stripe: '#ecf2f8', sockBand: '#ecf2f8' },
    away: { shirt: '#ecf2f8', shirtDark: '#bdc2c6', shorts: '#dee3e9', socks: '#ecf2f8',
            gkShirt: '#c828c8', gkDark: '#841a84', number: '#3884d2', hud: '#d1e2f2',
            emblem: 'disc', emblemColor: '#f2b810', cuff: '#3884d2', stripe: '#3884d2', sockBand: '#3884d2' },
    skin: ['#e8c0a0', '#d8a882', '#c49068'],
    hair: ['#2a1a12', '#1e1410', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',
    players: [
      { name: 'Emiliano Mart\u00ednez', short: 'E.MART\u00cdNEZ', num: 23, pos: 'GK', stats: { speed: 10, shoot: 10, tackle: 14, pass: 10, strength: 11, stamina: 10 }, traits: { obey: 11, aggro: 7, selfish: 6 }, special: '-', default: true,
        look: { style: 'swept', hair: '#2a1a12', skin: '#e0b08a', beard: 'stubble', face: {'jaw': 1.05, 'ear': 1.2, 'nose': 1.15, 'stub': 0.2}, expr: 'smile' } },
      { name: 'Cristian Romero', short: 'ROMERO', num: 13, pos: 'DF', stats: { speed: 12, shoot: 6, tackle: 13, pass: 10, strength: 12, stamina: 12 }, traits: { obey: 13, aggro: 16, selfish: 5 }, special: 'HOP', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#c08a62', beard: 'short', brow: 'thick', face: {'jaw': 1.05, 'nose': 1.1}, expr: 'calm', wrist: true } },
      { name: 'Lisandro Mart\u00ednez', short: 'LISANDRO', num: 25, pos: 'DF', stats: { speed: 9, shoot: 6, tackle: 13, pass: 12, strength: 12, stamina: 12 }, traits: { obey: 12, aggro: 15, selfish: 6 }, special: 'DRILL', default: true,
        look: { style: 'longwavy', hair: '#141010', skin: '#e8c0a0', face: {'chin': 0.2, 'eye': 1.05}, expr: 'smile' } },
      { name: 'Enzo Fern\u00e1ndez', short: 'ENZO', num: 24, pos: 'MF', stats: { speed: 11, shoot: 12, tackle: 9, pass: 14, strength: 11, stamina: 13 }, traits: { obey: 12, aggro: 12, selfish: 8 }, special: 'TORNADO', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#d4a07a', brow: 'thick', face: {'jaw': 1.0, 'nose': 1.05}, expr: 'calm' } },
      { name: 'Lautaro Mart\u00ednez', short: 'LAUTARO', num: 22, pos: 'FW', stats: { speed: 12, shoot: 13, tackle: 5, pass: 10, strength: 11, stamina: 16 }, traits: { obey: 15, aggro: 15, selfish: 8 }, special: 'CONDOR', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#d0a07a', beard: 'stubble', brow: 'thick', face: {'jaw': 1.05, 'stub': 0.42}, expr: 'calm' } },
      { name: 'Lionel Messi', short: 'MESSI', num: 10, pos: 'FW', stats: { speed: 9, shoot: 14, tackle: 4, pass: 16, strength: 8, stamina: 8 }, traits: { obey: 9, aggro: 8, selfish: 11 }, special: 'SUN', default: true, captain: true,
        look: { style: 'sidepart', hair: '#4a3020', skin: '#e4b894', beard: 'full', beardColor: '#5a3a22', face: {'jaw': 1.0, 'nose': 1.05}, expr: 'calm' } },
      { name: 'Juan Musso', short: 'MUSSO', num: 12, pos: 'GK', stats: { speed: 11, shoot: 8, tackle: 13, pass: 9, strength: 11, stamina: 10 }, traits: { obey: 10, aggro: 10, selfish: 8 }, special: '-',
        look: { style: 'quiff', hair: '#3a2418', skin: '#e4b894', beard: 'stubble', face: {'jaw': 0.92, 'chin': 0.4, 'stub': 0.24}, expr: 'calm' } },
      { name: 'Juan Foyth', short: 'FOYTH', num: 2, pos: 'DF', stats: { speed: 11, shoot: 7, tackle: 12, pass: 11, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 12, selfish: 7 }, special: 'COMET',
        look: { style: 'swept', hair: '#9a7448', skin: '#f0d0b4', beard: 'moustache', beardColor: '#6a4a2c', face: {'chin': 0.3, 'jaw': 0.95}, expr: 'calm' } },
      { name: 'Nicol\u00e1s Tagliafico', short: 'TAGLIAFICO', num: 3, pos: 'DF', stats: { speed: 8, shoot: 6, tackle: 12, pass: 10, strength: 11, stamina: 11 }, traits: { obey: 13, aggro: 16, selfish: 6 }, special: 'ZIGZAG',
        look: { style: 'swept', hair: '#3a2418', skin: '#e0b08a', beard: 'stubble', face: {'chin': 0.5, 'jaw': 0.88, 'nose': 1.15, 'stub': 0.28}, beardX: [[3.0, 4.05, 5.8, 4.05, 0.34, 'd'], [3.4, 6.9, 4.9, 7.0, 0.8, 'd']], expr: 'calm' } },
      { name: 'Nico Paz', short: 'PAZ', num: 18, pos: 'MF', stats: { speed: 11, shoot: 12, tackle: 7, pass: 15, strength: 9, stamina: 12 }, traits: { obey: 12, aggro: 9, selfish: 9 }, special: 'BANANA',
        look: { style: 'swept', hair: '#4a3020', skin: '#ecc8a8', face: {'chin': 0.4, 'jaw': 0.95}, expr: 'calm' } },
      { name: 'Alexis Mac Allister', short: 'MAC ALLISTER', num: 20, pos: 'MF', stats: { speed: 10, shoot: 10, tackle: 10, pass: 13, strength: 10, stamina: 12 }, traits: { obey: 13, aggro: 11, selfish: 6 }, special: 'PHOENIX',
        look: { style: 'receding', hair: '#b07a48', skin: '#f0ccb0', beard: 'stubble', beardColor: '#b07040', face: {'stub': 0.38, 'ear': 1.1}, expr: 'smile' } },
      { name: 'Gianluca Prestianni', short: 'PRESTIANNI', num: 7, pos: 'FW', stats: { speed: 12, shoot: 12, tackle: 8, pass: 11, strength: 10, stamina: 13 }, traits: { obey: 12, aggro: 15, selfish: 11 }, special: 'TANGO',
        look: { style: 'curlytop', hair: '#ded8c8', side: '#3a2a20', skin: '#e8c0a0', face: {'chin': -0.1, 'eye': 1.05}, expr: 'calm' } }
    ]
  },
  {
    id: 'BRA', name: 'BRAZIL', shortName: 'BRA',
    kit: { shirt: '#107642', shirtDark: '#0a4929', shorts: '#1e48b0', socks: '#107642',
           gkShirt: '#96d430', gkDark: '#638c20', number: '#f6d63a', hud: '#7cb497',
           emblem: 'disc', emblemColor: '#1e48b0', cuff: '#f6d63a', stripe: '#f6d63a', sockBand: '#f6d63a' },
    away: { shirt: '#f6d63a', shirtDark: '#c5ab2e', shorts: '#e7c937', socks: '#f6d63a',
            gkShirt: '#96d430', gkDark: '#638c20', number: '#107642', hud: '#d4c83b',
            emblem: 'disc', emblemColor: '#1e48b0', cuff: '#107642', stripe: '#107642', sockBand: '#107642' },
    skin: ['#c08a60', '#8a5a3c', '#6a4430'],
    hair: ['#141010', '#1e1410', '#2a1a12'],
    defaultFormation: '2-1-2',
    celebration: 'backflip',
    players: [
      { name: 'Alisson', short: 'ALISSON', num: 1, pos: 'GK', stats: { speed: 11, shoot: 11, tackle: 14, pass: 11, strength: 11, stamina: 9 }, traits: { obey: 12, aggro: 10, selfish: 8 }, special: '-', default: true,
        look: { style: 'longwavy', hair: '#3a2418', skin: '#e8c0a0', beard: 'thick', face: {'jaw': 1.05, 'nose': 1.1}, hairX: [[-7.0, 4.0, -6.2, 8.0, 2.2]], expr: 'smile' } },
      { name: 'Gabriel', short: 'GABRIEL', num: 3, pos: 'DF', stats: { speed: 12, shoot: 6, tackle: 14, pass: 10, strength: 15, stamina: 13 }, traits: { obey: 14, aggro: 14, selfish: 3 }, special: 'DRILL', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#7a4a30', face: {'jaw': 1.0, 'chin': 0.3, 'nose': 1.1}, expr: 'calm' } },
      { name: 'Marquinhos', short: 'MARQUINHOS', num: 4, pos: 'DF', stats: { speed: 11, shoot: 7, tackle: 13, pass: 10, strength: 12, stamina: 13 }, traits: { obey: 13, aggro: 12, selfish: 5 }, special: 'COMET', default: true, captain: true,
        look: { style: 'curlytop', hair: '#141010', side: '#1a1210', skin: '#c89068', beard: 'chin', face: {'jaw': 0.95, 'chin': 0.2}, expr: 'smile' } },
      { name: 'Bruno Guimar\u00e3es', short: 'GUIMAR\u00c3ES', num: 5, pos: 'MF', stats: { speed: 10, shoot: 11, tackle: 11, pass: 14, strength: 12, stamina: 14 }, traits: { obey: 13, aggro: 13, selfish: 8 }, special: 'VANISH', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#c89068', beard: 'short', brow: 'thick', face: {'jaw': 1.05}, expr: 'calm' } },
      { name: 'Vin\u00edcius J\u00fanior', short: 'VIN\u00cdCIUS', num: 7, pos: 'FW', stats: { speed: 15, shoot: 12, tackle: 4, pass: 12, strength: 11, stamina: 12 }, traits: { obey: 10, aggro: 13, selfish: 12 }, special: 'JAGUAR', default: true,
        look: { style: 'buzz', hair: '#141010', skin: '#5a3420', beard: 'moustache', face: {'jaw': 1.0, 'nose': 1.1}, expr: 'smile' } },
      { name: 'Raphinha', short: 'RAPHINHA', num: 11, pos: 'FW', stats: { speed: 13, shoot: 13, tackle: 7, pass: 12, strength: 10, stamina: 14 }, traits: { obey: 14, aggro: 13, selfish: 8 }, special: 'TAMBORIM', default: true,
        look: { style: 'swept', hair: '#141010', skin: '#9a6440', beard: 'chin', face: {'chin': 0.4, 'jaw': 0.95}, hairX: [[-8.6, -5.0, -8.6, -5.0, 2.2], [-5.0, -7.5, 5.0, -10.0, 0.35, 'l'], [-6.0, -5.0, 4.0, -8.2, 0.35, 'l']], expr: 'smile' } },
      { name: 'Ederson', short: 'EDERSON', num: 23, pos: 'GK', stats: { speed: 7, shoot: 16, tackle: 12, pass: 15, strength: 10, stamina: 10 }, traits: { obey: 11, aggro: 11, selfish: 6 }, special: '-',
        look: { style: 'swept', hair: '#2a1a12', skin: '#d4a07a', beard: 'short', face: {'jaw': 1.08, 'nose': 1.05}, expr: 'smile' } },
      { name: 'Carlos Augusto', short: 'C.AUGUSTO', num: 16, pos: 'DF', stats: { speed: 12, shoot: 10, tackle: 11, pass: 11, strength: 12, stamina: 11 }, traits: { obey: 12, aggro: 12, selfish: 8 }, special: 'HOP',
        look: { style: 'swept', hair: '#3a2418', skin: '#e4b894', beard: 'stubble', face: {'chin': 0.3, 'stub': 0.25}, expr: 'calm' } },
      { name: 'Wesley', short: 'WESLEY', num: 2, pos: 'DF', stats: { speed: 13, shoot: 9, tackle: 9, pass: 10, strength: 9, stamina: 13 }, traits: { obey: 11, aggro: 11, selfish: 8 }, special: 'ZIGZAG',
        look: { style: 'curlytop', hair: '#3a2a20', side: '#141010', skin: '#9a6844', beard: 'chin', beardColor: '#141010', face: {'jaw': 1.05}, expr: 'calm' } },
      { name: '\u00c9derson', short: '\u00c9DERSON', num: 15, pos: 'MF', stats: { speed: 11, shoot: 10, tackle: 12, pass: 12, strength: 12, stamina: 13 }, traits: { obey: 12, aggro: 11, selfish: 8 }, special: 'PHOENIX',
        look: { style: 'curly', hair: '#141010', skin: '#b07a52', beard: 'short', face: {'jaw': 1.05}, expr: 'smile' } },
      { name: 'Rodrygo', short: 'RODRYGO', num: 10, pos: 'FW', stats: { speed: 12, shoot: 13, tackle: 5, pass: 12, strength: 11, stamina: 11 }, traits: { obey: 11, aggro: 9, selfish: 9 }, special: 'ARARA',
        look: { style: 'short', hair: '#141010', skin: '#a8704a', face: {'chin': 0.1, 'eye': 1.05}, expr: 'smile' } },
      { name: 'Jo\u00e3o Pedro', short: 'JO\u00c3O PEDRO', num: 9, pos: 'FW', stats: { speed: 13, shoot: 12, tackle: 5, pass: 11, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 12, selfish: 8 }, special: 'WAVE',
        look: { style: 'swept', hair: '#141010', skin: '#6a4028', beard: 'chin', face: {'chin': 0.3}, hairX: [[-5.5, -6.5, 5.0, -9.8, 0.35, 'l'], [-6.5, -4.2, 4.2, -8.0, 0.35, 'l'], [-4.0, -8.8, 5.6, -10.8, 0.35, 'l']], expr: 'calm' } }
    ]
  },
  {
    id: 'FRA', name: 'FRANCE', shortName: 'FRA',
    kit: { shirt: '#183476', shirtDark: '#0f2049', shorts: '#122657', socks: '#c8202e',
           gkShirt: '#8a8a94', gkDark: '#5b5b62', number: '#f4f4f4', hud: '#808fb4',
           emblem: 'disc', emblemColor: '#d8b040', cuff: '#f4f4f4', stripe: '#f4f4f4', sockBand: '#f4f4f4' },
    away: { shirt: '#f2eee4', shirtDark: '#c2beb6', shorts: '#e3e0d6', socks: '#f2eee4',
            gkShirt: '#8a8a94', gkDark: '#5b5b62', number: '#183476', hud: '#d1d2d3',
            emblem: 'disc', emblemColor: '#d8b040', cuff: '#183476', stripe: '#183476', sockBand: '#183476' },
    skin: ['#5e3c28', '#7a4e34', '#e8c0a0'],
    hair: ['#141010', '#1e1410', '#2a1a12'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',
    players: [
      { name: 'Mike Maignan', short: 'MAIGNAN', num: 16, pos: 'GK', stats: { speed: 9, shoot: 13, tackle: 13, pass: 12, strength: 11, stamina: 13 }, traits: { obey: 12, aggro: 10, selfish: 4 }, special: '-', default: true,
        look: { style: 'short', hair: '#141010', skin: '#5a3424', beard: 'chin', face: {'jaw': 1.05, 'nose': 1.1}, beardX: [[3.2, 6.6, 5.0, 6.9, 1.1]], expr: 'calm' } },
      { name: 'Dayot Upamecano', short: 'UPAMECANO', num: 4, pos: 'DF', stats: { speed: 12, shoot: 6, tackle: 14, pass: 13, strength: 15, stamina: 11 }, traits: { obey: 13, aggro: 14, selfish: 6 }, special: 'DRILL', default: true,
        look: { style: 'buzz', hair: '#141010', skin: '#4a2c1c', beard: 'short', face: {'jaw': 1.1, 'head': 1.03}, expr: 'calm' } },
      { name: 'William Saliba', short: 'SALIBA', num: 17, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 14, pass: 11, strength: 14, stamina: 13 }, traits: { obey: 13, aggro: 13, selfish: 5 }, special: 'TORNADO', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#9a6440', beard: 'chin', face: {'jaw': 1.0, 'chin': 0.3}, expr: 'calm' } },
      { name: 'Manu Kon\u00e9', short: 'KON\u00c9', num: 8, pos: 'MF', stats: { speed: 12, shoot: 11, tackle: 11, pass: 12, strength: 13, stamina: 13 }, traits: { obey: 13, aggro: 14, selfish: 8 }, special: 'VANISH', default: true,
        look: { style: 'longwavy', hair: '#141010', skin: '#4a2c1c', beard: 'chin', face: {'chin': 0.3}, hairX: [[-6.8, 0.0, -7.2, 8.5, 0.7, 'l'], [-5.0, 1.5, -5.2, 8.0, 0.7, 'l'], [-8.2, -2.0, -8.8, 6.0, 0.6, 'l']], expr: 'calm' } },
      { name: 'Kylian Mbapp\u00e9', short: 'MBAPP\u00c9', num: 10, pos: 'FW', stats: { speed: 16, shoot: 14, tackle: 2, pass: 13, strength: 10, stamina: 12 }, traits: { obey: 9, aggro: 5, selfish: 13 }, special: 'ROOSTER', default: true, captain: true,
        look: { style: 'buzz', hair: '#141010', skin: '#8a5434', face: {'ear': 1.25, 'jaw': 1.0, 'nose': 1.1}, expr: 'smile' } },
      { name: 'Michael Olise', short: 'OLISE', num: 7, pos: 'FW', stats: { speed: 12, shoot: 14, tackle: 6, pass: 16, strength: 12, stamina: 12 }, traits: { obey: 10, aggro: 7, selfish: 10 }, special: 'TGV', default: true,
        look: { style: 'long', hair: '#141010', skin: '#5a3424', beard: 'moustache', face: {'chin': 0.3, 'jaw': 0.95}, hairX: [[5.6, -7.0, 6.6, -1.0, 0.9], [-6.8, 0.0, -7.2, 8.5, 0.7, 'l'], [-4.8, 2.0, -5.0, 8.0, 0.7, 'l'], [5.6, -6.5, 6.4, -1.5, 0.35, 'l']], expr: 'calm' } },
      { name: 'Lucas Chevalier', short: 'CHEVALIER', num: 1, pos: 'GK', stats: { speed: 10, shoot: 8, tackle: 12, pass: 10, strength: 10, stamina: 11 }, traits: { obey: 11, aggro: 10, selfish: 9 }, special: '-',
        look: { style: 'buzz', hair: '#6a4a30', skin: '#ecc6a6', face: {'jaw': 1.0, 'ear': 1.1}, expr: 'smile' } },
      { name: 'Jules Kound\u00e9', short: 'KOUND\u00c9', num: 5, pos: 'DF', stats: { speed: 12, shoot: 11, tackle: 11, pass: 11, strength: 12, stamina: 12 }, traits: { obey: 12, aggro: 11, selfish: 7 }, special: 'HOP',
        look: { style: 'curlytop', hair: '#1a1210', side: '#141010', skin: '#6a4028', face: {'chin': 0.2}, hairX: [[0.0, -10.5, 1.0, -12.2, 1.6], [3.0, -10.0, 3.8, -11.6, 1.4]], expr: 'smile' } },
      { name: 'Th\u00e9o Hern\u00e1ndez', short: 'HERN\u00c1NDEZ', num: 22, pos: 'DF', stats: { speed: 13, shoot: 10, tackle: 10, pass: 10, strength: 11, stamina: 12 }, traits: { obey: 10, aggro: 14, selfish: 8 }, special: 'COMET',
        look: { style: 'swept', hair: '#2a1a12', skin: '#e0b08a', beard: 'short', brow: 'thick', face: {'jaw': 1.05, 'nose': 1.1}, hairX: [[-3.5, -10.6, -3.5, -10.6, 2.2], [-3.5, -10.6, -3.5, -10.6, 1.0, 'd']], expr: 'calm' } },
      { name: 'Boubacar Kamara', short: 'KAMARA', num: 6, pos: 'MF', stats: { speed: 12, shoot: 7, tackle: 13, pass: 12, strength: 11, stamina: 13 }, traits: { obey: 12, aggro: 10, selfish: 5 }, special: 'PHOENIX',
        look: { style: 'curlytop', hair: '#141010', side: '#141010', skin: '#8a5a3a', beard: 'short', face: {'jaw': 1.05}, expr: 'calm' } },
      { name: 'Ousmane Demb\u00e9l\u00e9', short: 'DEMB\u00c9L\u00c9', num: 11, pos: 'FW', stats: { speed: 14, shoot: 13, tackle: 5, pass: 12, strength: 8, stamina: 12 }, traits: { obey: 12, aggro: 10, selfish: 10 }, special: 'GARGOYLE',
        look: { style: 'buzz', hair: '#141010', skin: '#4a2c1c', beard: 'stubble', face: {'jaw': 1.0, 'chin': 0.2, 'stub': 0.3}, expr: 'smile' } },
      { name: 'Marcus Thuram', short: 'THURAM', num: 15, pos: 'FW', stats: { speed: 14, shoot: 12, tackle: 4, pass: 11, strength: 13, stamina: 11 }, traits: { obey: 11, aggro: 10, selfish: 9 }, special: 'GOLD',
        look: { style: 'buzz', hair: '#141010', skin: '#4a2c1c', beard: 'chin', face: {'chin': 0.5, 'jaw': 0.95, 'nose': 1.1}, expr: 'calm' } }
    ]
  },
  {
    id: 'ITA', name: 'ITALY', shortName: 'ITA',
    kit: { shirt: '#1248a8', shirtDark: '#0b2d68', shorts: '#0d357c', socks: '#1248a8',
           gkShirt: '#aa78f0', gkDark: '#704f9e', number: '#f4f4f4', hud: '#7d9acf',
           emblem: 'disc', emblemColor: '#2aa050', cuff: '#f4f4f4', stripe: '#f4f4f4', sockBand: '#f4f4f4' },
    away: { shirt: '#e8f2ee', shirtDark: '#bac2be', shorts: '#dae3e0', socks: '#e8f2ee',
            gkShirt: '#aa78f0', gkDark: '#704f9e', number: '#1248a8', hud: '#c8d8e3',
            emblem: 'disc', emblemColor: '#2aa050', cuff: '#1248a8', stripe: '#1248a8', sockBand: '#1248a8' },
    skin: ['#e8c0a0', '#d8a882', '#f0c8a8'],
    hair: ['#2a1a12', '#1e1410', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',
    players: [
      { name: 'Gianluigi Donnarumma', short: 'DONNARUMMA', num: 1, pos: 'GK', stats: { speed: 10, shoot: 11, tackle: 14, pass: 11, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 11, selfish: 4 }, special: '-', default: true,
        look: { style: 'swept', hair: '#1a1210', skin: '#d8a882', beard: 'full', face: {'jaw': 1.1, 'head': 1.03}, expr: 'smile' } },
      { name: 'Alessandro Bastoni', short: 'BASTONI', num: 23, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 12, pass: 13, strength: 13, stamina: 12 }, traits: { obey: 14, aggro: 14, selfish: 6 }, special: 'DRILL', default: true,
        look: { style: 'messy', hair: '#1e1410', skin: '#ecc6a6', face: {'chin': 0.45, 'jaw': 0.95}, expr: 'calm' } },
      { name: 'Giovanni Di Lorenzo', short: 'DI LORENZO', num: 2, pos: 'DF', stats: { speed: 12, shoot: 9, tackle: 12, pass: 10, strength: 13, stamina: 16 }, traits: { obey: 14, aggro: 13, selfish: 3 }, special: 'HOP', default: true,
        look: { style: 'curlytop', hair: '#4a3020', side: '#3a2418', skin: '#d8a882', beard: 'chin', face: {'chin': 0.3}, expr: 'calm' } },
      { name: 'Nicol\u00f2 Barella', short: 'BARELLA', num: 18, pos: 'MF', stats: { speed: 12, shoot: 11, tackle: 11, pass: 13, strength: 11, stamina: 16 }, traits: { obey: 15, aggro: 16, selfish: 7 }, special: 'SPLIT', default: true, captain: true,
        look: { style: 'swept', hair: '#9a7448', skin: '#ecc6a6', face: {'jaw': 1.08, 'head': 1.03}, expr: 'calm' } },
      { name: 'Nicol\u00f2 Zaniolo', short: 'ZANIOLO', num: 20, pos: 'FW', stats: { speed: 12, shoot: 12, tackle: 5, pass: 11, strength: 12, stamina: 10 }, traits: { obey: 9, aggro: 12, selfish: 10 }, special: 'SHIELD', default: true,
        look: { style: 'sidepart', hair: '#4a3020', skin: '#ecc6a6', face: {'chin': 0.45, 'jaw': 0.95, 'nose': 1.1}, expr: 'calm' } },
      { name: 'Mateo Retegui', short: 'RETEGUI', num: 19, pos: 'FW', stats: { speed: 11, shoot: 12, tackle: 5, pass: 10, strength: 12, stamina: 11 }, traits: { obey: 12, aggro: 12, selfish: 7 }, special: 'VESUVIO', default: true,
        look: { style: 'quiff', hair: '#5a3a22', skin: '#f0ccb0', beard: 'stubble', face: {'jaw': 1.05, 'stub': 0.18}, expr: 'calm' } },
      { name: 'Marco Carnesecchi', short: 'CARNESECCHI', num: 12, pos: 'GK', stats: { speed: 11, shoot: 7, tackle: 14, pass: 6, strength: 12, stamina: 12 }, traits: { obey: 11, aggro: 9, selfish: 5 }, special: '-',
        look: { style: 'swept', hair: '#5a3a22', skin: '#ecc6a6', beard: 'stubble', face: {'chin': 0.4, 'jaw': 0.92, 'stub': 0.24}, hairX: [[-5.4, -4.0, -6.6, 2.5, 2.0]], expr: 'calm' } },
      { name: 'Gianluca Mancini', short: 'MANCINI', num: 5, pos: 'DF', stats: { speed: 11, shoot: 6, tackle: 13, pass: 9, strength: 13, stamina: 13 }, traits: { obey: 14, aggro: 15, selfish: 4 }, special: 'ZIGZAG',
        look: { style: 'fade', hair: '#141010', skin: '#d4a07a', beard: 'stubble', face: {'ear': 1.25, 'chin': 0.3, 'stub': 0.2}, expr: 'calm' } },
      { name: 'Federico Dimarco', short: 'DIMARCO', num: 3, pos: 'DF', stats: { speed: 11, shoot: 12, tackle: 10, pass: 13, strength: 10, stamina: 11 }, traits: { obey: 14, aggro: 11, selfish: 7 }, special: 'COMET',
        look: { style: 'bald', hair: '#9a7448', skin: '#ecc6a6', beard: 'short', beardColor: '#9a7448', face: {'jaw': 1.0, 'ear': 1.1}, expr: 'calm' } },
      { name: 'Sandro Tonali', short: 'TONALI', num: 8, pos: 'MF', stats: { speed: 13, shoot: 9, tackle: 12, pass: 11, strength: 12, stamina: 14 }, traits: { obey: 15, aggro: 13, selfish: 5 }, special: 'PHOENIX',
        look: { style: 'sidepart', hair: '#2a1a12', skin: '#e4b894', face: {'eye': 1.05}, hairX: [[-6.0, -3.0, -7.0, 3.0, 2.2]], expr: 'smile' } },
      { name: 'Matteo Politano', short: 'POLITANO', num: 7, pos: 'FW', stats: { speed: 12, shoot: 11, tackle: 7, pass: 11, strength: 8, stamina: 11 }, traits: { obey: 12, aggro: 6, selfish: 8 }, special: 'VESPA',
        look: { style: 'short', hair: '#141010', skin: '#d8a882', beard: 'stubble', face: {'stub': 0.32, 'jaw': 1.0}, expr: 'smile' } },
      { name: 'Mattia Zaccagni', short: 'ZACCAGNI', num: 9, pos: 'FW', stats: { speed: 12, shoot: 11, tackle: 4, pass: 12, strength: 9, stamina: 9 }, traits: { obey: 11, aggro: 10, selfish: 10 }, special: 'GONDOLA',
        look: { style: 'swept', hair: '#141010', skin: '#d0a07a', beard: 'short', brow: 'thick', face: {'chin': 0.3, 'nose': 1.1}, expr: 'calm' } }
    ]
  },
  {
    id: 'ESP', name: 'SPAIN', shortName: 'ESP',
    kit: { shirt: '#a81824', shirtDark: '#680f16', shorts: '#1a2a6c', socks: '#1a2a6c',
           gkShirt: '#20b8a8', gkDark: '#15796f', number: '#f2c010', hud: '#cf8087',
           emblem: 'disc', emblemColor: '#f2c010', cuff: '#f2c010', stripe: '#f2c010', sockBand: '#f2c010' },
    away: { shirt: '#f2ebda', shirtDark: '#c2bcae', shorts: '#e3ddcd', socks: '#f2ebda',
            gkShirt: '#20b8a8', gkDark: '#15796f', number: '#a81824', hud: '#e7cbbf',
            emblem: 'disc', emblemColor: '#f2c010', cuff: '#a81824', stripe: '#a81824', sockBand: '#a81824' },
    skin: ['#e8c0a0', '#d8a882', '#a87048'],
    hair: ['#2a1a12', '#1e1410', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',
    players: [
      { name: 'David Raya', short: 'RAYA', num: 1, pos: 'GK', stats: { speed: 11, shoot: 12, tackle: 15, pass: 12, strength: 10, stamina: 11 }, traits: { obey: 11, aggro: 10, selfish: 8 }, special: '-', default: true,
        look: { style: 'swept', hair: '#1a1210', skin: '#d4a07a', beard: 'short', brow: 'thick', face: {'chin': 0.35, 'nose': 1.15}, hairX: [[-8.2, -4.5, -8.2, -4.5, 1.8]], expr: 'calm' } },
      { name: 'Pau Cubars\u00ed', short: 'CUBARS\u00cd', num: 5, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 13, pass: 13, strength: 11, stamina: 12 }, traits: { obey: 12, aggro: 11, selfish: 7 }, special: 'HOP', default: true,
        look: { style: 'messy', hair: '#141010', skin: '#e8c0a0', face: {'chin': 0.1}, expr: 'smile' } },
      { name: 'Eric Garc\u00eda', short: 'GARC\u00cdA', num: 4, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 12, pass: 12, strength: 11, stamina: 13 }, traits: { obey: 14, aggro: 11, selfish: 5 }, special: 'ZIGZAG', default: true,
        look: { style: 'fade', hair: '#141010', skin: '#d8a882', beard: 'short', face: {'jaw': 1.0}, expr: 'smile' } },
      { name: 'Pedri', short: 'PEDRI', num: 20, pos: 'MF', stats: { speed: 10, shoot: 11, tackle: 8, pass: 15, strength: 8, stamina: 13 }, traits: { obey: 13, aggro: 9, selfish: 8 }, special: 'BANANA', default: true,
        look: { style: 'short', hair: '#141010', skin: '#e4b894', face: {'chin': 0.1, 'eye': 1.05}, expr: 'smile' } },
      { name: 'Lamine Yamal', short: 'YAMAL', num: 19, pos: 'FW', stats: { speed: 12, shoot: 13, tackle: 5, pass: 15, strength: 10, stamina: 11 }, traits: { obey: 11, aggro: 7, selfish: 11 }, special: 'TORO', default: true,
        look: { style: 'curlytop', hair: '#e8d088', side: '#141010', skin: '#a8704a', face: {'chin': 0.1}, expr: 'smile' } },
      { name: 'Mikel Oyarz\u00e1bal', short: 'OYARZ\u00c1BAL', num: 21, pos: 'FW', stats: { speed: 9, shoot: 12, tackle: 8, pass: 13, strength: 10, stamina: 12 }, traits: { obey: 12, aggro: 10, selfish: 8 }, special: 'CAPE', default: true, captain: true,
        look: { style: 'sidepart', hair: '#2a1a12', skin: '#ecc6a6', face: {'chin': 0.4}, expr: 'smile' } },
      { name: 'Unai Sim\u00f3n', short: 'SIM\u00d3N', num: 23, pos: 'GK', stats: { speed: 11, shoot: 11, tackle: 12, pass: 12, strength: 12, stamina: 11 }, traits: { obey: 12, aggro: 10, selfish: 7 }, special: '-',
        look: { style: 'fade', hair: '#2a1a12', skin: '#e0b08a', beard: 'short', face: {'jaw': 1.05}, expr: 'smile' } },
      { name: 'Marc Cucurella', short: 'CUCURELLA', num: 24, pos: 'DF', stats: { speed: 12, shoot: 8, tackle: 12, pass: 11, strength: 10, stamina: 13 }, traits: { obey: 14, aggro: 15, selfish: 5 }, special: 'PHOENIX',
        look: { style: 'curly', hair: '#2a1a12', skin: '#e0b08a', beard: 'stubble', face: {'stub': 0.32}, hairX: [[-7.6, -1.0, -7.4, 7.5, 3.0], [-4.8, 3.0, -4.6, 8.5, 2.4], [7.2, -4.0, 7.4, 0.5, 1.6]], expr: 'smile', wrist: true } },
      { name: 'Marcos Llorente', short: 'LLORENTE', num: 14, pos: 'DF', stats: { speed: 12, shoot: 9, tackle: 11, pass: 10, strength: 12, stamina: 14 }, traits: { obey: 13, aggro: 12, selfish: 6 }, special: 'CANNON',
        look: { style: 'swept', hair: '#c8a868', skin: '#f0ccb0', face: {'chin': 0.4, 'jaw': 0.95}, expr: 'calm' } },
      { name: 'Ferm\u00edn', short: 'FERM\u00cdN', num: 16, pos: 'MF', stats: { speed: 11, shoot: 13, tackle: 7, pass: 12, strength: 10, stamina: 12 }, traits: { obey: 12, aggro: 13, selfish: 8 }, special: 'COMET',
        look: { style: 'wavy', hair: '#5a3a22', skin: '#e8c0a0', face: {'jaw': 1.0}, expr: 'smile' } },
      { name: 'Dani Olmo', short: 'OLMO', num: 10, pos: 'MF', stats: { speed: 9, shoot: 12, tackle: 7, pass: 14, strength: 9, stamina: 10 }, traits: { obey: 12, aggro: 8, selfish: 8 }, special: 'SPIRE',
        look: { style: 'quiff', hair: '#2a1a12', skin: '#e4b894', beard: 'stubble', face: {'stub': 0.15, 'jaw': 1.02}, expr: 'calm' } },
      { name: 'Nico Williams', short: 'N.WILLIAMS', num: 17, pos: 'FW', stats: { speed: 12, shoot: 10, tackle: 7, pass: 12, strength: 11, stamina: 12 }, traits: { obey: 13, aggro: 11, selfish: 8 }, special: 'FLAMENCO',
        look: { style: 'curlytop', hair: '#e8d8a0', side: '#141010', skin: '#3a2418', face: {'chin': 0.2, 'jaw': 0.98}, expr: 'smile' } }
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
