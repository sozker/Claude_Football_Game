"""Build team blocks for js/data/teams.js from FM player pages saved by hand.

Usage:  python tools/build_squads.py            (all teams in TEAMS below)
        python tools/build_squads.py ARG BRA    (only these)

For each team: reads "team manual scrap/<folder>/*.html" (tools/fm_pages_to_json.py),
writes data/fm/<ID>.json, converts FM attributes with tools/fm_to_game.py, picks the
starting six by overall rating (same weights as js/data/ratings.js), and replaces or
appends the team's block in js/data/teams.js. Kits, captains, numbers and looks are set here.
"""
import json, os, re, sys, importlib.util

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, 'tools', name + '.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
pages = load('fm_pages_to_json'); conv = load('fm_to_game')

W = {'GK': {'tackle': .5, 'strength': .2, 'speed': .12, 'pass': .1, 'stamina': .08},
     'DF': {'tackle': .36, 'strength': .22, 'speed': .18, 'pass': .12, 'stamina': .08, 'shoot': .04},
     'MF': {'pass': .3, 'stamina': .16, 'tackle': .16, 'speed': .14, 'shoot': .14, 'strength': .1},
     'FW': {'shoot': .4, 'speed': .26, 'pass': .16, 'strength': .1, 'stamina': .08}}
def overall(stats, pos):
    v = sum(stats[k] * w for k, w in W[pos].items())
    return max(1, min(99, round(30 + (v - 1) * 4.6)))

def game_pos(fm_pos):
    p = fm_pos.split(' ')[0].upper()
    if p == 'GK': return 'GK'
    if p.startswith('D') and p != 'DM' or p.startswith('WB'): return 'DF'
    if p in ('DM', 'MC', 'AMC', 'ML', 'MR', 'M'): return 'MF'
    return 'FW'          # ST, AML, AMR, F...

def L(style, hair, skin=None, beard=None, expr='calm', side=None, wrist=False, beard_color=None, brow=None, brow_color=None,
      face=None, cap=None, hair_x=None, beard_x=None, eyes=None):
    d = {'style': style, 'hair': hair}
    if side: d['side'] = side
    if skin: d['skin'] = skin
    if beard: d['beard'] = beard
    if beard_color: d['beardColor'] = beard_color
    if brow: d['brow'] = brow
    if brow_color: d['browColor'] = brow_color
    if face: d['face'] = face            # per-player head: jaw, chin, head, ear, nose, eye, browY
    if cap: d['cap'] = cap               # his own hairline [r, frontX, frontY, topY, napeX, napeY, tone]
    if hair_x: d['hairX'] = hair_x       # his own hair shapes [x1, y1, x2, y2, r, tone(d/l/s)]
    if beard_x: d['beardX'] = beard_x
    if eyes: d['eyes'] = eyes
    d['expr'] = expr
    if wrist: d['wrist'] = True
    return d

# per team: folder, header, captain, and per player: (short, num, look[, special])
TEAMS = {
 'JPN': {'folder': 'Japan', 'captain': 'Takefusa Kubo', 'players': {
   'Zion Suzuki': ('SUZUKI', 1, L('curlytop', '#141010', '#4a2c1c', side='#141010', expr='calm', face={'jaw': 1.1, 'head': 1.03, 'nose': 1.1}), 'CANNON'),
   'Kosei Tani': ('TANI', 12, L('fringe', '#141018', '#ecc6a6', expr='smile', face={'eye': 0.92, 'chin': 0.2})),
   'Takehiro Tomiyasu': ('TOMIYASU', 22, L('wavy', '#141018', '#e4b894', expr='calm', face={'chin': 0.35, 'eye': 0.92}), 'DRILL'),
   'Hiroki Ito': ('H.ITO', 21, L('sidepart', '#141018', '#e8c0a0', expr='calm', face={'chin': 0.3, 'eye': 0.9}, beard_x=[[3.7, 6.7, 4.3, 7.0, 0.55]]), 'COMET'),
   'Tsuyoshi Watanabe': ('WATANABE', 4, L('short', '#141018', '#e4b894', expr='smile', face={'jaw': 1.08, 'eye': 0.9})),
   'Gotoku Sakai': ('SAKAI', 2, L('sidepart', '#5a3a22', '#e8c0a0', expr='calm', face={'chin': 0.45, 'jaw': 0.95, 'eye': 0.92}, hair_x=[[-5.6, -3.5, -6.8, 2.0, 2.0]])),
   'Kaishu Sano': ('SANO', 13, L('fringe', '#4a3020', '#e4b894', expr='calm', face={'eye': 0.92, 'jaw': 1.02})),
   'Daichi Kamada': ('KAMADA', 15, L('sidepart', '#5a3a22', '#e8c0a0', expr='smile', face={'eye': 0.92, 'jaw': 1.0}), 'SPLIT'),
   'Takefusa Kubo': ('KUBO', 20, L('longwavy', '#8a6440', '#e8c0a0', beard='stubble', expr='calm', face={'eye': 0.95, 'stub': 0.18}), 'KITSUNE'),
   'Kaoru Mitoma': ('MITOMA', 7, L('sidepart', '#141018', '#e0b08a', expr='smile', face={'eye': 0.92, 'jaw': 0.98}), 'KATANA'),
   'Ritsu Doan': ('DOAN', 10, L('fade', '#a07a48', '#e4b894', expr='calm', face={'jaw': 1.05, 'eye': 0.92}), 'SHURIKEN'),
   'Ayase Ueda': ('UEDA', 18, L('fringe', '#141018', '#e8c0a0', expr='smile', face={'eye': 0.92}, hair_x=[[-6.0, -2.5, -7.0, 3.0, 2.2], [5.6, -5.5, 6.6, -2.6, 1.6]]), 'KOI')}},
 'TUR': {'folder': 'Turkey', 'captain': 'Hakan \u00c7alhano\u011flu',
         'pos': {'Arda G\u00fcler': 'FW'}, 'start': ['Arda G\u00fcler'],   # user's choice: G\u00fcler up front, always starts
         'players': {
   'U\u011furcan \u00c7ak\u0131r': ('\u00c7AKIR', 1, L('fade', '#1a1210', '#d0a07a', beard='stubble', expr='calm', face={'jaw': 0.92, 'chin': 0.4, 'nose': 1.15, 'stub': 0.3}, beard_x=[[3.0, 4.05, 5.8, 4.05, 0.3, 'd'], [3.4, 6.9, 4.9, 7.0, 0.75, 'd']]), 'CANNON'),
   'Berke \u00d6zer': ('\u00d6ZER', 12, L('fade', '#1e1410', '#e4bc9c', beard='stubble', expr='calm', face={'jaw': 0.9, 'chin': 0.5, 'nose': 1.1, 'stub': 0.15})),
   'Abd\u00fclkerim Bardakc\u0131': ('BARDAKCI', 14, L('fade', '#4a3020', '#dca880', beard='short', expr='smile', face={'jaw': 1.1}), 'DRILL'),
   'Ozan Kabak': ('KABAK', 15, L('curlytop', '#141010', '#b88058', side='#1a1412', beard='stubble', expr='calm', wrist=True, brow='thick', face={'jaw': 1.1, 'head': 1.03, 'nose': 1.2, 'stub': 0.35})),
   'Ferdi Kad\u0131o\u011flu': ('KADIO\u011eLU', 20, L('longwavy', '#3a2418', '#e4b894', beard='short', expr='smile', face={'chin': 0.3, 'nose': 1.1}), 'ZIGZAG'),
   'Zeki \u00c7elik': ('\u00c7ELIK', 2, L('short', '#141010', '#c89670', beard='stubble', expr='calm', brow='thick', face={'chin': 0.4, 'nose': 1.25, 'stub': 0.45}), 'HOP'),
   'Hakan \u00c7alhano\u011flu': ('\u00c7ALHANO\u011eLU', 10, L('receding', '#2a1a12', '#d0a07a', beard='short', expr='smile', face={'chin': 0.5, 'jaw': 0.95, 'nose': 1.15, 'ear': 1.15}), 'DRUM'),
   'Orkun K\u00f6k\u00e7\u00fc': ('K\u00d6K\u00c7\u00dc', 6, L('quiff', '#3a2418', '#ecc6a6', beard='thick', beard_color='#8a4422', brow='thick', expr='calm', face={'jaw': 1.05}), 'SIPAHI'),
   'Arda G\u00fcler': ('G\u00dcLER', 8, L('sidepart', '#4a2c18', '#ecc8a8', expr='smile', face={'chin': -0.2, 'nose': 0.9, 'eye': 1.05}), 'WOLF'),
   'Kenan Y\u0131ld\u0131z': ('YILDIZ', 19, L('swept', '#5a3a22', '#f0d4bc', expr='calm', face={'chin': 0.5, 'jaw': 0.95, 'nose': 1.1}), 'TB2'),
   'Bar\u0131\u015f Alper Y\u0131lmaz': ('YILMAZ', 21, L('quiff', '#5a3a22', '#e0b08a', beard='short', expr='grin'), 'FERRY'),
   'Yunus Akg\u00fcn': ('AKG\u00dcN', 11, L('fade', '#6a4428', '#e0b08a', beard='stubble', beard_color='#7a5030', expr='smile', face={'chin': 0.4, 'stub': 0.35}), 'EYE')}},
 'ARG': {'folder': 'Argentina', 'captain': 'Lionel Messi', 'header': """    id: 'ARG', name: 'ARGENTINA', shortName: 'ARG',
    kit: { shirt: '#3884d2', shirtDark: '#235282', shorts: '#1c1c28', socks: '#3884d2',
           gkShirt: '#c828c8', gkDark: '#841a84', number: '#ffffff', hud: '#92bbe6',
           emblem: 'disc', emblemColor: '#f2b810', cuff: '#ecf2f8', stripe: '#ecf2f8', sockBand: '#ecf2f8' },
    away: { shirt: '#ecf2f8', shirtDark: '#bdc2c6', shorts: '#dee3e9', socks: '#ecf2f8',
            gkShirt: '#c828c8', gkDark: '#841a84', number: '#3884d2', hud: '#d1e2f2',
            emblem: 'disc', emblemColor: '#f2b810', cuff: '#3884d2', stripe: '#3884d2', sockBand: '#3884d2' },
    skin: ['#e8c0a0', '#d8a882', '#c49068'],
    hair: ['#2a1a12', '#1e1410', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',""", 'players': {
   'Emiliano Mart\u00ednez': ('E.MART\u00cdNEZ', 23, L('swept', '#2a1a12', '#e0b08a', beard='stubble', expr='smile', face={'jaw': 1.05, 'ear': 1.2, 'nose': 1.15, 'stub': 0.2})),
   'Juan Musso': ('MUSSO', 12, L('quiff', '#3a2418', '#e4b894', beard='stubble', expr='calm', face={'jaw': 0.92, 'chin': 0.4, 'stub': 0.24})),
   'Cristian Romero': ('ROMERO', 13, L('fade', '#141010', '#c08a62', beard='short', expr='calm', brow='thick', wrist=True, face={'jaw': 1.05, 'nose': 1.1})),
   'Lisandro Mart\u00ednez': ('LISANDRO', 25, L('longwavy', '#141010', '#e8c0a0', expr='smile', face={'chin': 0.2, 'eye': 1.05})),
   'Juan Foyth': ('FOYTH', 2, L('swept', '#9a7448', '#f0d0b4', beard='moustache', beard_color='#6a4a2c', expr='calm', face={'chin': 0.3, 'jaw': 0.95})),
   'Nicol\u00e1s Tagliafico': ('TAGLIAFICO', 3, L('swept', '#3a2418', '#e0b08a', beard='stubble', expr='calm', face={'chin': 0.5, 'jaw': 0.88, 'nose': 1.15, 'stub': 0.28}, beard_x=[[3.0, 4.05, 5.8, 4.05, 0.34, 'd'], [3.4, 6.9, 4.9, 7.0, 0.8, 'd']])),
   'Alexis Mac Allister': ('MAC ALLISTER', 20, L('receding', '#b07a48', '#f0ccb0', beard='stubble', beard_color='#b07040', expr='smile', face={'stub': 0.38, 'ear': 1.1})),
   'Enzo Fern\u00e1ndez': ('ENZO', 24, L('fade', '#141010', '#d4a07a', expr='calm', brow='thick', face={'jaw': 1.0, 'nose': 1.05})),
   'Nico Paz': ('PAZ', 18, L('swept', '#4a3020', '#ecc8a8', expr='calm', face={'chin': 0.4, 'jaw': 0.95})),
   'Lionel Messi': ('MESSI', 10, L('sidepart', '#4a3020', '#e4b894', beard='full', beard_color='#5a3a22', expr='calm', face={'jaw': 1.0, 'nose': 1.05}), 'SUN'),
   'Lautaro Mart\u00ednez': ('LAUTARO', 22, L('fade', '#141010', '#d0a07a', beard='stubble', expr='calm', brow='thick', face={'jaw': 1.05, 'stub': 0.42}), 'CONDOR'),
   'Gianluca Prestianni': ('PRESTIANNI', 7, L('curlytop', '#ded8c8', '#e8c0a0', expr='calm', side='#3a2a20', face={'chin': -0.1, 'eye': 1.05}), 'TANGO')}},
 'BRA': {'folder': 'Brazil', 'captain': 'Marquinhos', 'header': """    id: 'BRA', name: 'BRAZIL', shortName: 'BRA',
    kit: { shirt: '#107642', shirtDark: '#0a4929', shorts: '#1e48b0', socks: '#107642',
           gkShirt: '#96d430', gkDark: '#638c20', number: '#f6d63a', hud: '#7cb497',
           emblem: 'disc', emblemColor: '#1e48b0', cuff: '#f6d63a', stripe: '#f6d63a', sockBand: '#f6d63a' },
    away: { shirt: '#f6d63a', shirtDark: '#c5ab2e', shorts: '#e7c937', socks: '#f6d63a',
            gkShirt: '#96d430', gkDark: '#638c20', number: '#107642', hud: '#d4c83b',
            emblem: 'disc', emblemColor: '#1e48b0', cuff: '#107642', stripe: '#107642', sockBand: '#107642' },
    skin: ['#c08a60', '#8a5a3c', '#6a4430'],
    hair: ['#141010', '#1e1410', '#2a1a12'],
    defaultFormation: '2-1-2',
    celebration: 'backflip',""", 'players': {
   'Alisson': ('ALISSON', 1, L('longwavy', '#3a2418', '#e8c0a0', beard='thick', expr='smile', face={'jaw': 1.05, 'nose': 1.1}, hair_x=[[-7.0, 4.0, -6.2, 8.0, 2.2]])),
   'Ederson': ('EDERSON', 23, L('swept', '#2a1a12', '#d4a07a', beard='short', expr='smile', face={'jaw': 1.08, 'nose': 1.05})),
   'Marquinhos': ('MARQUINHOS', 4, L('curlytop', '#141010', '#c89068', side='#1a1210', beard='chin', expr='smile', face={'jaw': 0.95, 'chin': 0.2})),
   'Gabriel': ('GABRIEL', 3, L('fade', '#141010', '#7a4a30', expr='calm', face={'jaw': 1.0, 'chin': 0.3, 'nose': 1.1})),
   'Wesley': ('WESLEY', 2, L('curlytop', '#3a2a20', '#9a6844', side='#141010', beard='chin', beard_color='#141010', expr='calm', face={'jaw': 1.05})),
   'Carlos Augusto': ('C.AUGUSTO', 16, L('swept', '#3a2418', '#e4b894', beard='stubble', expr='calm', face={'chin': 0.3, 'stub': 0.25})),
   'Bruno Guimar\u00e3es': ('GUIMAR\u00c3ES', 5, L('fade', '#141010', '#c89068', beard='short', expr='calm', brow='thick', face={'jaw': 1.05})),
   '\u00c9derson': ('\u00c9DERSON', 15, L('curly', '#141010', '#b07a52', beard='short', expr='smile', face={'jaw': 1.05})),
   'Vin\u00edcius J\u00fanior': ('VIN\u00cdCIUS', 7, L('buzz', '#141010', '#5a3420', beard='moustache', expr='smile', face={'jaw': 1.0, 'nose': 1.1}), 'JAGUAR'),
   'Raphinha': ('RAPHINHA', 11, L('swept', '#141010', '#9a6440', beard='chin', expr='smile', face={'chin': 0.4, 'jaw': 0.95}, hair_x=[[-8.6, -5.0, -8.6, -5.0, 2.2], [-5.0, -7.5, 5.0, -10.0, 0.35, 'l'], [-6.0, -5.0, 4.0, -8.2, 0.35, 'l']]), 'TAMBORIM'),
   'Rodrygo': ('RODRYGO', 10, L('short', '#141010', '#a8704a', expr='smile', face={'chin': 0.1, 'eye': 1.05}), 'ARARA'),
   'Jo\u00e3o Pedro': ('JO\u00c3O PEDRO', 9, L('swept', '#141010', '#6a4028', beard='chin', expr='calm', face={'chin': 0.3}, hair_x=[[-5.5, -6.5, 5.0, -9.8, 0.35, 'l'], [-6.5, -4.2, 4.2, -8.0, 0.35, 'l'], [-4.0, -8.8, 5.6, -10.8, 0.35, 'l']]), 'WAVE')}},
 'FRA': {'folder': 'France', 'captain': 'Kylian Mbapp\u00e9', 'header': """    id: 'FRA', name: 'FRANCE', shortName: 'FRA',
    kit: { shirt: '#183476', shirtDark: '#0f2049', shorts: '#122657', socks: '#c8202e',
           gkShirt: '#8a8a94', gkDark: '#5b5b62', number: '#f4f4f4', hud: '#808fb4',
           emblem: 'disc', emblemColor: '#d8b040', cuff: '#f4f4f4', stripe: '#f4f4f4', sockBand: '#f4f4f4' },
    away: { shirt: '#f2eee4', shirtDark: '#c2beb6', shorts: '#e3e0d6', socks: '#f2eee4',
            gkShirt: '#8a8a94', gkDark: '#5b5b62', number: '#183476', hud: '#d1d2d3',
            emblem: 'disc', emblemColor: '#d8b040', cuff: '#183476', stripe: '#183476', sockBand: '#183476' },
    skin: ['#5e3c28', '#7a4e34', '#e8c0a0'],
    hair: ['#141010', '#1e1410', '#2a1a12'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',""", 'players': {
   'Mike Maignan': ('MAIGNAN', 16, L('short', '#141010', '#5a3424', beard='chin', expr='calm', face={'jaw': 1.05, 'nose': 1.1}, beard_x=[[3.2, 6.6, 5.0, 6.9, 1.1]])),
   'Lucas Chevalier': ('CHEVALIER', 1, L('buzz', '#6a4a30', '#ecc6a6', expr='smile', face={'jaw': 1.0, 'ear': 1.1})),
   'William Saliba': ('SALIBA', 17, L('fade', '#141010', '#9a6440', beard='chin', expr='calm', face={'jaw': 1.0, 'chin': 0.3})),
   'Dayot Upamecano': ('UPAMECANO', 4, L('buzz', '#141010', '#4a2c1c', beard='short', expr='calm', face={'jaw': 1.1, 'head': 1.03})),
   'Jules Kound\u00e9': ('KOUND\u00c9', 5, L('curlytop', '#1a1210', '#6a4028', side='#141010', expr='smile', face={'chin': 0.2}, hair_x=[[0.0, -10.5, 1.0, -12.2, 1.6], [3.0, -10.0, 3.8, -11.6, 1.4]])),
   'Th\u00e9o Hern\u00e1ndez': ('HERN\u00c1NDEZ', 22, L('swept', '#2a1a12', '#e0b08a', beard='short', expr='calm', brow='thick', face={'jaw': 1.05, 'nose': 1.1}, hair_x=[[-3.5, -10.6, -3.5, -10.6, 2.2], [-3.5, -10.6, -3.5, -10.6, 1.0, 'd']])),
   'Boubacar Kamara': ('KAMARA', 6, L('curlytop', '#141010', '#8a5a3a', side='#141010', beard='short', expr='calm', face={'jaw': 1.05})),
   'Manu Kon\u00e9': ('KON\u00c9', 8, L('longwavy', '#141010', '#4a2c1c', beard='chin', expr='calm', face={'chin': 0.3}, hair_x=[[-6.8, 0.0, -7.2, 8.5, 0.7, 'l'], [-5.0, 1.5, -5.2, 8.0, 0.7, 'l'], [-8.2, -2.0, -8.8, 6.0, 0.6, 'l']]), 'GOLD'),
   'Kylian Mbapp\u00e9': ('MBAPP\u00c9', 10, L('buzz', '#141010', '#8a5434', expr='smile', face={'ear': 1.25, 'jaw': 1.0, 'nose': 1.1}), 'ROOSTER'),
   'Ousmane Demb\u00e9l\u00e9': ('DEMB\u00c9L\u00c9', 11, L('buzz', '#141010', '#4a2c1c', beard='stubble', expr='smile', face={'jaw': 1.0, 'chin': 0.2, 'stub': 0.3}), 'GARGOYLE'),
   'Marcus Thuram': ('THURAM', 15, L('buzz', '#141010', '#4a2c1c', beard='chin', expr='calm', face={'chin': 0.5, 'jaw': 0.95, 'nose': 1.1}), 'BAGUETTE'),
   'Michael Olise': ('OLISE', 7, L('long', '#141010', '#5a3424', beard='moustache', expr='calm', face={'chin': 0.3, 'jaw': 0.95}, hair_x=[[5.6, -7.0, 6.6, -1.0, 0.9], [-6.8, 0.0, -7.2, 8.5, 0.7, 'l'], [-4.8, 2.0, -5.0, 8.0, 0.7, 'l'], [5.6, -6.5, 6.4, -1.5, 0.35, 'l']]), 'TGV')}},
 'ITA': {'folder': 'Italy', 'captain': 'Nicol\u00f2 Barella', 'header': """    id: 'ITA', name: 'ITALY', shortName: 'ITA',
    kit: { shirt: '#1248a8', shirtDark: '#0b2d68', shorts: '#0d357c', socks: '#1248a8',
           gkShirt: '#aa78f0', gkDark: '#704f9e', number: '#f4f4f4', hud: '#7d9acf',
           emblem: 'disc', emblemColor: '#2aa050', cuff: '#f4f4f4', stripe: '#f4f4f4', sockBand: '#f4f4f4' },
    away: { shirt: '#e8f2ee', shirtDark: '#bac2be', shorts: '#dae3e0', socks: '#e8f2ee',
            gkShirt: '#aa78f0', gkDark: '#704f9e', number: '#1248a8', hud: '#c8d8e3',
            emblem: 'disc', emblemColor: '#2aa050', cuff: '#1248a8', stripe: '#1248a8', sockBand: '#1248a8' },
    skin: ['#e8c0a0', '#d8a882', '#f0c8a8'],
    hair: ['#2a1a12', '#1e1410', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',""", 'players': {
   'Gianluigi Donnarumma': ('DONNARUMMA', 1, L('swept', '#1a1210', '#d8a882', beard='full', expr='smile', face={'jaw': 1.1, 'head': 1.03})),
   'Marco Carnesecchi': ('CARNESECCHI', 12, L('swept', '#5a3a22', '#ecc6a6', beard='stubble', expr='calm', face={'chin': 0.4, 'jaw': 0.92, 'stub': 0.24}, hair_x=[[-5.4, -4.0, -6.6, 2.5, 2.0]])),
   'Alessandro Bastoni': ('BASTONI', 23, L('messy', '#1e1410', '#ecc6a6', expr='calm', face={'chin': 0.45, 'jaw': 0.95})),
   'Giovanni Di Lorenzo': ('DI LORENZO', 2, L('curlytop', '#4a3020', '#d8a882', side='#3a2418', beard='chin', expr='calm', face={'chin': 0.3})),
   'Gianluca Mancini': ('MANCINI', 5, L('fade', '#141010', '#d4a07a', beard='stubble', expr='calm', face={'ear': 1.25, 'chin': 0.3, 'stub': 0.2})),
   'Federico Dimarco': ('DIMARCO', 3, L('bald', '#9a7448', '#ecc6a6', beard='short', beard_color='#9a7448', expr='calm', face={'jaw': 1.0, 'ear': 1.1})),
   'Nicol\u00f2 Barella': ('BARELLA', 18, L('swept', '#9a7448', '#ecc6a6', expr='calm', face={'jaw': 1.08, 'head': 1.03})),
   'Sandro Tonali': ('TONALI', 8, L('sidepart', '#2a1a12', '#e4b894', expr='smile', face={'eye': 1.05}, hair_x=[[-6.0, -3.0, -7.0, 3.0, 2.2]])),
   'Nicol\u00f2 Zaniolo': ('ZANIOLO', 20, L('sidepart', '#4a3020', '#ecc6a6', expr='calm', face={'chin': 0.45, 'jaw': 0.95, 'nose': 1.1}), 'SHIELD'),
   'Matteo Politano': ('POLITANO', 7, L('short', '#141010', '#d8a882', beard='stubble', expr='smile', face={'stub': 0.32, 'jaw': 1.0}), 'VESPA'),
   'Mattia Zaccagni': ('ZACCAGNI', 9, L('swept', '#141010', '#d0a07a', beard='short', expr='calm', brow='thick', face={'chin': 0.3, 'nose': 1.1}), 'GONDOLA'),
   'Mateo Retegui': ('RETEGUI', 19, L('quiff', '#5a3a22', '#f0ccb0', beard='stubble', expr='calm', face={'jaw': 1.05, 'stub': 0.18}), 'VESUVIO')}},
 'ESP': {'folder': 'Spain', 'captain': 'Mikel Oyarz\u00e1bal', 'header': """    id: 'ESP', name: 'SPAIN', shortName: 'ESP',
    kit: { shirt: '#a81824', shirtDark: '#680f16', shorts: '#1a2a6c', socks: '#1a2a6c',
           gkShirt: '#20b8a8', gkDark: '#15796f', number: '#f2c010', hud: '#cf8087',
           emblem: 'disc', emblemColor: '#f2c010', cuff: '#f2c010', stripe: '#f2c010', sockBand: '#f2c010' },
    away: { shirt: '#f2ebda', shirtDark: '#c2bcae', shorts: '#e3ddcd', socks: '#f2ebda',
            gkShirt: '#20b8a8', gkDark: '#15796f', number: '#a81824', hud: '#e7cbbf',
            emblem: 'disc', emblemColor: '#f2c010', cuff: '#a81824', stripe: '#a81824', sockBand: '#a81824' },
    skin: ['#e8c0a0', '#d8a882', '#a87048'],
    hair: ['#2a1a12', '#1e1410', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',""", 'players': {
   'Unai Sim\u00f3n': ('SIM\u00d3N', 23, L('fade', '#2a1a12', '#e0b08a', beard='short', expr='smile', face={'jaw': 1.05})),
   'David Raya': ('RAYA', 1, L('swept', '#1a1210', '#d4a07a', beard='short', expr='calm', brow='thick', face={'chin': 0.35, 'nose': 1.15}, hair_x=[[-8.2, -4.5, -8.2, -4.5, 1.8]])),
   'Pau Cubars\u00ed': ('CUBARS\u00cd', 5, L('messy', '#141010', '#e8c0a0', expr='smile', face={'chin': 0.1})),
   'Eric Garc\u00eda': ('GARC\u00cdA', 4, L('fade', '#141010', '#d8a882', beard='short', expr='smile', face={'jaw': 1.0})),
   'Marc Cucurella': ('CUCURELLA', 24, L('curly', '#2a1a12', '#e0b08a', beard='stubble', expr='smile', wrist=True, face={'stub': 0.32}, hair_x=[[-7.6, -1.0, -7.4, 7.5, 3.0], [-4.8, 3.0, -4.6, 8.5, 2.4], [7.2, -4.0, 7.4, 0.5, 1.6]])),
   'Marcos Llorente': ('LLORENTE', 14, L('swept', '#c8a868', '#f0ccb0', expr='calm', face={'chin': 0.4, 'jaw': 0.95})),
   'Pedri': ('PEDRI', 20, L('short', '#141010', '#e4b894', expr='smile', face={'chin': 0.1, 'eye': 1.05})),
   'Dani Olmo': ('OLMO', 10, L('quiff', '#2a1a12', '#e4b894', beard='stubble', expr='calm', face={'stub': 0.15, 'jaw': 1.02}), 'SPIRE'),
   'Ferm\u00edn': ('FERM\u00cdN', 16, L('wavy', '#5a3a22', '#e8c0a0', expr='smile', face={'jaw': 1.0})),
   'Lamine Yamal': ('YAMAL', 19, L('curlytop', '#e8d088', '#a8704a', side='#141010', expr='smile', face={'chin': 0.1}), 'TORO'),
   'Nico Williams': ('N.WILLIAMS', 17, L('curlytop', '#e8d8a0', '#3a2418', side='#141010', expr='smile', face={'chin': 0.2, 'jaw': 0.98}), 'FLAMENCO'),
   'Mikel Oyarz\u00e1bal': ('OYARZ\u00c1BAL', 21, L('sidepart', '#2a1a12', '#ecc6a6', expr='smile', face={'chin': 0.4}), 'CAPE')}},
 # Morocco (FM27 pages, 2026-12-23). Kits: the user's Atlas Maroon rgb(154,18,42) home / Mint Chalk rgb(230,242,234) away,
 # Moroccan green trim; keepers in saffron (no other team's keeper wears it). Brahim Diaz and Saibari (AMC in FM) play FW
 # (user's choice) so each of the 4 forwards gets one of the user's shots.
 'MAR': {'folder': 'Morocco', 'captain': 'Achraf Hakimi', 'pos': {'Brahim D\u00edaz': 'FW', 'Ismael Saibari': 'FW'}, 'header': """    id: 'MAR', name: 'MOROCCO', shortName: 'MAR',
    kit: { shirt: '#9a122a', shirtDark: '#640b1b', shorts: '#0f3f26', socks: '#9a122a',
           gkShirt: '#f2c81e', gkDark: '#a8860e', number: '#ffffff', hud: '#e0687e',
           emblem: 'disc', emblemColor: '#1e8a46', cuff: '#1e8a46', stripe: '#1e8a46', sockBand: '#1e8a46' },
    away: { shirt: '#e6f2ea', shirtDark: '#b4c6b8', shorts: '#d6e6da', socks: '#e6f2ea',
            gkShirt: '#f2c81e', gkDark: '#a8860e', number: '#9a122a', hud: '#eef6f0',
            emblem: 'disc', emblemColor: '#1e8a46', cuff: '#9a122a', stripe: '#1e8a46', sockBand: '#9a122a' },
    skin: ['#e4b894', '#d4a07a', '#b07850'],
    hair: ['#141010', '#2a1a12', '#3a2418'],
    defaultFormation: '2-1-2',
    celebration: 'backflip',""", 'players': {
   'Yassine Bounou': ('BOUNOU', 1, L('wavy', '#1e1410', '#e4b894', expr='smile', face={'jaw': 0.92, 'chin': 0.4})),
   'Alaa Bellaarouch': ('BELLAAROUCH', 12, L('short', '#141010', '#d4a07a', expr='calm', face={'jaw': 1.0})),
   'Achraf Hakimi': ('HAKIMI', 2, L('fade', '#141010', '#c8946a', beard='stubble', expr='grin', face={'jaw': 1.02, 'stub': 0.35})),
   'Nayef Aguerd': ('AGUERD', 5, L('short', '#141010', '#e0b08a', expr='grin', brow='thick', face={'chin': 0.4, 'jaw': 0.95})),
   'Abdelkabir Abqar': ('ABQAR', 18, L('quiff', '#141010', '#ecc8a8', beard='short', expr='grin', brow='thick', face={'jaw': 1.05})),
   'Souffian El Karouani': ('EL KAROUANI', 3, L('wavy', '#5a3a22', '#ecc8a8', beard='stubble', expr='smile', face={'stub': 0.1})),
   'Ayyoub Bouaddi': ('BOUADDI', 8, L('curly', '#141010', '#c8946a', beard='chin', expr='smile', face={'chin': 0.4, 'jaw': 0.9})),
   'Neil El Aynaoui': ('EL AYNAOUI', 24, L('curlytop', '#6a4a2c', '#e4b894', side='#3a2a20', beard='goatee', expr='calm')),
   'Ismael Saibari': ('SAIBARI', 11, L('fade', '#141010', '#dcae86', beard='thick', expr='calm', brow='thick', face={'jaw': 1.05}), 'ZELLIGE'),
   'Brahim D\u00edaz': ('BRAHIM', 10, L('short', '#2a1a12', '#e8c0a0', expr='smile', brow='thick', face={'jaw': 0.95, 'chin': 0.35}), 'BERRAD'),
   'Ez Abde': ('EZ ABDE', 16, L('curlytop', '#2a1a12', '#d8a882', side='#2a1a12', beard='short', expr='calm'), 'KOUMMYA'),
   'Soufiane Rahimi': ('RAHIMI', 9, L('buzz', '#141010', '#a06c48', expr='smile', face={'jaw': 0.9, 'chin': 0.4}), 'ATLAS')}},
 'EGY': {'folder': 'Egypt', 'captain': 'Mohamed Salah', 'header': """    id: 'EGY', name: 'EGYPT', shortName: 'EGY',
    kit: { shirt: '#bc1620', shirtDark: '#7c0e15', shorts: '#161414', socks: '#161414',
           gkShirt: '#6ccaf6', gkDark: '#2e86b4', number: '#ffffff', hud: '#f06a70',
           emblem: 'disc', emblemColor: '#e0b020', cuff: '#161414', stripe: '#f4f0e6', sockBand: '#bc1620' },
    away: { shirt: '#f5edd6', shirtDark: '#c8bea0', shorts: '#e8dcc0', socks: '#f5edd6',
            gkShirt: '#6ccaf6', gkDark: '#2e86b4', number: '#bc1620', hud: '#fbf6e8',
            emblem: 'disc', emblemColor: '#e0b020', cuff: '#bc1620', stripe: '#161414', sockBand: '#bc1620' },
    skin: ['#d8a880', '#c08a62', '#9a6844'],
    hair: ['#141010', '#1a1410', '#2a1a12'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',""", 'players': {
   'Mohamed El Shenawy': ('EL SHENAWY', 1, L('short', '#1a1410', '#c89a74', beard='stubble', expr='calm', face={'stub': 0.08})),
   'Oufa Shobeir': ('SHOBEIR', 16, L('curlytop', '#141010', '#c89470', side='#141010', beard='short', expr='smile', face={'jaw': 0.95})),
   'Mohamed Hany': ('HANY', 3, L('curly', '#141010', '#c8946a', beard='goatee', expr='calm', face={'chin': 0.4})),
   'Mohamed Abdelmonem': ('ABDELMONEM', 4, L('fade', '#141010', '#e0b088', beard='chin', expr='grin', brow='thick')),
   'Hossam Abdelmaguid': ('ABDELMAGUID', 6, L('short', '#141010', '#9a6844', beard='goatee', expr='smile', face={'jaw': 0.95})),
   'Ahmed Fatouh': ('FATOUH', 13, L('receding', '#2a1a12', '#c89878', beard='stubble', expr='calm', face={'stub': 0.1})),
   'Hamdi Fathy': ('FATHY', 8, L('curlytop', '#141010', '#c08a62', side='#141010', beard='chin', expr='grin')),
   'Abdallah El Said': ('EL SAID', 19, L('sidepart', '#1a1410', '#d0a07a', beard='thick', expr='calm', brow='thick')),
   'Emam Ashour': ('ASHOUR', 21, L('curly', '#141010', '#c08a62', expr='grin'), 'SCARAB'),
   'Mohamed Salah': ('SALAH', 10, L('short', '#1a1410', '#c8946a', beard='full', expr='smile', brow='thick'), 'KHOPESH'),
   'Omar Marmoush': ('MARMOUSH', 7, L('short', '#141010', '#c08a62', beard='goatee', expr='calm', brow='thick'), 'EAGLE'),
   'Mostafa Mohamed': ('MOSTAFA', 9, L('buzz', '#141010', '#a87048', expr='grin', face={'jaw': 1.0}), 'PYRAMID')}},
 'IRN': {'folder': 'Iran', 'captain': 'Mehdi Taremi', 'pos': {'Amir Hossein Hosseinzadeh': 'FW'}, 'header': """    id: 'IRN', name: 'IRAN', shortName: 'IRN',
    kit: { shirt: '#12804c', shirtDark: '#0a5232', shorts: '#0e2a1e', socks: '#12804c',
           gkShirt: '#34343c', gkDark: '#16161c', number: '#ffffff', hud: '#5ad09a',
           emblem: 'disc', emblemColor: '#c8102e', cuff: '#c8102e', stripe: '#f2f0e8', sockBand: '#f2f0e8' },
    away: { shirt: '#f2f0e8', shirtDark: '#c2c0b6', shorts: '#e4e2d8', socks: '#f2f0e8',
            gkShirt: '#34343c', gkDark: '#16161c', number: '#12804c', hud: '#f6f5ee',
            emblem: 'disc', emblemColor: '#c8102e', cuff: '#12804c', stripe: '#c8102e', sockBand: '#12804c' },
    skin: ['#d8a882', '#c8946a', '#b88058'],
    hair: ['#141010', '#1a1410', '#2a1a12'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',""", 'players': {
   'Alireza Beiranvand': ('BEIRANVAND', 1, L('swept', '#141010', '#d0a07a', expr='smile', face={'jaw': 0.95})),
   'Payam Niazmand': ('NIAZMAND', 12, L('short', '#1a1410', '#d0a07a', beard='stubble', expr='calm', face={'stub': 0.08})),
   'Ramin Rezaeian': ('REZAEIAN', 2, L('fade', '#141010', '#c08a62', beard='short', expr='calm')),
   'Hossein Kanaani': ('KANAANI', 4, L('quiff', '#141010', '#c8946a', beard='thick', expr='grin', brow='thick')),
   'Rouzbeh Cheshmi': ('CHESHMI', 6, L('receding', '#2a1a12', '#d0a882', beard='thick', expr='calm', brow='thick')),
   'Mohammad Naderi': ('NADERI', 3, L('long', '#141010', '#c8946a', beard='goatee', expr='calm')),
   'Ahmad Nourollahi': ('NOUROLLAHI', 21, L('receding', '#2a1a12', '#d8b090', beard='short', expr='calm')),
   'Omid Nourafkan': ('NOURAFKAN', 8, L('wavy', '#141010', '#d0a07a', beard='short', expr='grin')),
   'Amir Hossein Hosseinzadeh': ('HOSSEINZADEH', 17, L('buzz', '#6a5a48', '#e0b896', expr='grin'), 'CARPET'),
   'Mehdi Torabi': ('TORABI', 14, L('short', '#141010', '#c8946a', beard='stubble', expr='calm', brow='thick', face={'stub': 0.12}), 'SAMOVAR'),
   'Mehdi Ghayedi': ('GHAYEDI', 11, L('short', '#b8b8b8', '#b88058', beard='short', beard_color='#1a1410', brow_color='#1a1410', expr='calm'), 'CHEETAH'),
   'Mehdi Taremi': ('TAREMI', 9, L('quiff', '#141010', '#d8a882', beard='short', expr='grin', brow='thick'), 'SHAHED')}},
 'GER': {'folder': 'Germany', 'captain': 'Joshua Kimmich', 'pos': {'Florian Wirtz': 'FW', 'Jamal Musiala': 'FW', 'Serge Gnabry': 'FW'}, 'header': """    id: 'GER', name: 'GERMANY', shortName: 'GER',
    kit: { shirt: '#1c1e22', shirtDark: '#0c0d10', shorts: '#141518', socks: '#1c1e22',
           gkShirt: '#7ef0b8', gkDark: '#3aa878', number: '#ffce00', hud: '#f0d040',
           emblem: 'disc', emblemColor: '#ffce00', cuff: '#dd0000', stripe: '#ffce00', sockBand: '#dd0000' },
    away: { shirt: '#f0f2f5', shirtDark: '#c0c4cc', shorts: '#e2e5ea', socks: '#f0f2f5',
            gkShirt: '#7ef0b8', gkDark: '#3aa878', number: '#1c1e22', hud: '#f6f7f9',
            emblem: 'disc', emblemColor: '#1c1e22', cuff: '#1c1e22', stripe: '#dd0000', sockBand: '#1c1e22' },
    skin: ['#f0c8a8', '#e8c0a0', '#8a5a3a'],
    hair: ['#6a4a30', '#c8a060', '#141010'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',""", 'players': {
   'Marc-Andr\u00e9 ter Stegen': ('TER STEGEN', 1, L('short', '#b08a5a', '#f0c8a8', beard='stubble', expr='calm', face={'stub': 0.08})),
   'Oliver Baumann': ('BAUMANN', 12, L('swept', '#8a6a48', '#e8c0a0', beard='short', beard_color='#8a6a48', expr='calm')),
   'Joshua Kimmich': ('KIMMICH', 6, L('short', '#c8a060', '#f0c8a8', expr='calm')),
   'Jonathan Tah': ('TAH', 4, L('buzz', '#141010', '#8a5a3a', beard='short', expr='calm', brow='thick')),
   'Nico Schlotterbeck': ('SCHLOTTERBECK', 15, L('sidepart', '#7a5a3a', '#f0ccb0', expr='calm')),
   'David Raum': ('RAUM', 3, L('receding', '#a08060', '#f0c8a8', beard='stubble', beard_color='#a08060', expr='calm', face={'stub': 0.15})),
   'Felix Nmecha': ('NMECHA', 8, L('fade', '#141010', '#6a4228', beard='goatee', expr='grin')),
   'Pascal Gro\u00df': ('GROSS', 13, L('sidepart', '#4a3220', '#e8c0a0', expr='smile')),
   'Florian Wirtz': ('WIRTZ', 17, L('wavy', '#6a4a30', '#f0c8a8', beard='moustache', beard_color='#6a4a30', expr='smile'), 'MASSKRUG'),
   'Jamal Musiala': ('MUSIALA', 10, L('fade', '#1a1410', '#c0905e', expr='calm'), 'AUTOBAHN'),
   'Serge Gnabry': ('GNABRY', 20, L('long', '#1a1410', '#8a5a3a', beard='short', expr='calm'), 'ADLER'),
   'Kai Havertz': ('HAVERTZ', 7, L('quiff', '#8a6a48', '#e8c0a0', beard='short', beard_color='#7a5a3a', expr='calm'), 'TANK')}},
 'GRE': {'folder': 'Greece', 'captain': 'Kostas Tsimikas', 'pos': {'Giannis Konstantelias': 'FW', 'Konstantinos Karetsas': 'FW', 'Petros Mantalos': 'MF'}, 'header': """    id: 'GRE', name: 'GREECE', shortName: 'GRE',
    kit: { shirt: '#125cb8', shirtDark: '#0a3a78', shorts: '#0c2a58', socks: '#125cb8',
           gkShirt: '#ff5a5a', gkDark: '#c02a3a', number: '#ffffff', hud: '#80b8f0',
           emblem: 'disc', emblemColor: '#ffffff', cuff: '#ffffff', stripe: '#ffffff', sockBand: '#ffffff' },
    away: { shirt: '#ecf3fa', shirtDark: '#b8c4d2', shorts: '#dce6f2', socks: '#ecf3fa',
            gkShirt: '#ff5a5a', gkDark: '#c02a3a', number: '#125cb8', hud: '#f2f7fc',
            emblem: 'disc', emblemColor: '#125cb8', cuff: '#125cb8', stripe: '#125cb8', sockBand: '#125cb8' },
    skin: ['#f0c8a8', '#e8c0a0', '#e0b890'],
    hair: ['#2a1a12', '#3a2418', '#7a5a3a'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',""", 'players': {
   'Odysseas Vlachodimos': ('VLACHODIMOS', 1, L('short', '#2a1a12', '#e8c0a0', beard='stubble', expr='calm', face={'stub': 0.08})),
   'Christos Mandas': ('MANDAS', 12, L('short', '#2a1a12', '#e8c0a0', expr='calm', face={'jaw': 1.0})),
   'Lazaros Rota': ('ROTA', 2, L('curlytop', '#8a6a48', '#e8c0a0', side='#6a4a30', expr='grin')),
   'Kostas Koulierakis': ('KOULIERAKIS', 5, L('fade', '#1a1410', '#e0b890', beard='stubble', expr='calm', brow='thick', face={'stub': 0.12})),
   'Konstantinos Mavropanos': ('MAVROPANOS', 4, L('quiff', '#3a2418', '#e8c0a0', beard='short', expr='grin')),
   'Kostas Tsimikas': ('TSIMIKAS', 21, L('receding', '#2a1a12', '#e8c0a0', beard='goatee', expr='grin')),
   'Christos Zafeiris': ('ZAFEIRIS', 8, L('wavy', '#6a4a30', '#e8c0a0', beard='short', beard_color='#6a4a30', expr='smile')),
   'Petros Mantalos': ('MANTALOS', 20, L('short', '#1a1410', '#e0b890', beard='chin', expr='calm', brow='thick')),
   'Giannis Konstantelias': ('KONSTANTELIAS', 10, L('short', '#b89060', '#f0c8a8', expr='smile'), 'HOPLITE'),
   'Konstantinos Karetsas': ('KARETSAS', 11, L('short', '#7a5a3a', '#f0c8a8', expr='calm'), 'SIPHON'),
   'Christos Tzolis': ('TZOLIS', 7, L('sidepart', '#7a5a3a', '#f0c8a8', expr='calm'), 'DOLPHIN'),
   'Vangelis Pavlidis': ('PAVLIDIS', 9, L('buzz', '#1a1410', '#d0a07a', beard='thick', expr='calm', brow='thick'), 'DORIC')}},
 'POR': {'folder': 'Portugal', 'captain': 'Bruno Fernandes', 'pos': {'Bruno Fernandes': 'FW'}, 'start': ['Diogo Costa'], 'header': """    id: 'POR', name: 'PORTUGAL', shortName: 'POR',
    kit: { shirt: '#7a142c', shirtDark: '#4c0c1c', shorts: '#14402a', socks: '#7a142c',
           gkShirt: '#c8643c', gkDark: '#8a3a1c', number: '#f0d060', hud: '#e07890',
           emblem: 'disc', emblemColor: '#1a7a3a', cuff: '#1a7a3a', stripe: '#e0b030', sockBand: '#1a7a3a' },
    away: { shirt: '#e8f2ef', shirtDark: '#b4c6c0', shorts: '#d6e6e2', socks: '#e8f2ef',
            gkShirt: '#c8643c', gkDark: '#8a3a1c', number: '#7a142c', hud: '#f0f7f5',
            emblem: 'disc', emblemColor: '#7a142c', cuff: '#7a142c', stripe: '#1a7a3a', sockBand: '#7a142c' },
    skin: ['#e8c0a0', '#d8a882', '#5a3420'],
    hair: ['#1a1410', '#3a2418', '#5a3a22'],
    defaultFormation: '2-1-2',
    celebration: 'backflip',""", 'players': {
   'Diogo Costa': ('D.COSTA', 22, L('fade', '#1a1410', '#e0b890', beard='short', expr='calm', brow='thick')),
   'Rui Silva': ('RUI SILVA', 12, L('short', '#1a1410', '#e0b890', beard='short', expr='calm')),
   'Matheus Nunes': ('NUNES', 2, L('curlytop', '#1a1410', '#d8a882', side='#1a1410', beard='short', expr='calm')),
   'R\u00faben Dias': ('DIAS', 4, L('swept', '#5a3a22', '#e8c0a0', beard='short', beard_color='#5a3a22', expr='grin')),
   'Renato Veiga': ('VEIGA', 3, L('curly', '#1a1410', '#b07850', beard='goatee', expr='calm')),
   'Nuno Mendes': ('MENDES', 19, L('buzz', '#141010', '#5a3420', expr='grin')),
   'Vitinha': ('VITINHA', 23, L('curlytop', '#3a2418', '#e8c0a0', side='#3a2418', beard='goatee', expr='calm')),
   'Bernardo Silva': ('BERNARDO', 10, L('short', '#5a3a22', '#e0b890', beard='short', beard_color='#5a3a22', expr='grin')),
   'Bruno Fernandes': ('BRUNO', 8, L('quiff', '#3a2418', '#e8c0a0', beard='thick', expr='calm', brow='thick'), 'GALO'),
   'Francisco Trinc\u00e3o': ('TRINCAO', 17, L('longwavy', '#6a4a30', '#f0c8a8', beard='moustache', beard_color='#6a4a30', expr='calm'), 'ESPADA'),
   'Gon\u00e7alo Guedes': ('GUEDES', 11, L('wavy', '#2a1a12', '#e0b890', beard='short', expr='calm'), 'AZULEJO'),
   'Gon\u00e7alo Ramos': ('RAMOS', 9, L('quiff', '#1a1410', '#d8a882', beard='short', expr='calm'), 'IBWOLF')}},
 'USA': {'folder': 'USA', 'captain': 'Christian Pulisic', 'pos': {'Malik Tillman': 'FW'}, 'header': """    id: 'USA', name: 'USA', shortName: 'USA',
    kit: { shirt: '#142a60', shirtDark: '#0a1838', shorts: '#0e1c44', socks: '#142a60',
           gkShirt: '#ff9ccc', gkDark: '#c0608c', number: '#ffffff', hud: '#6080d0',
           emblem: 'disc', emblemColor: '#c8102e', cuff: '#c8102e', stripe: '#c8102e', sockBand: '#ffffff' },
    away: { shirt: '#f0f3f8', shirtDark: '#bcc4d4', shorts: '#dce2ee', socks: '#f0f3f8',
            gkShirt: '#ff9ccc', gkDark: '#c0608c', number: '#142a60', hud: '#f4f6fa',
            emblem: 'disc', emblemColor: '#142a60', cuff: '#c8102e', stripe: '#142a60', sockBand: '#c8102e' },
    skin: ['#e8c0a0', '#a06a48', '#5a3420'],
    hair: ['#1a1410', '#3a2418', '#e0dcc8'],
    defaultFormation: '2-1-2',
    celebration: 'kneeslide',""", 'players': {
   'Matt Freese': ('FREESE', 1, L('short', '#3a2418', '#ecc8a8', expr='calm')),
   'Matt Turner': ('TURNER', 12, L('short', '#5a3a22', '#e8c0a0', beard='stubble', expr='calm')),
   'Timothy Weah': ('WEAH', 21, L('buzz', '#141010', '#5a3420', expr='smile')),
   'Chris Richards': ('RICHARDS', 3, L('curly', '#2a1a12', '#a06a48', beard='moustache', expr='grin')),
   'Cameron Carter-Vickers': ('C.VICKERS', 20, L('buzz', '#1a1410', '#c08a60', beard='full', expr='calm', brow='thick')),
   'Antonee Robinson': ('ROBINSON', 5, L('curlytop', '#e0dcc8', '#a06a48', side='#2a1a12', beard_color='#2a1a12', brow_color='#2a1a12', expr='grin')),
   'Weston McKennie': ('McKENNIE', 8, L('curlytop', '#1a1410', '#b07850', side='#1a1410', beard='stubble', expr='calm')),
   'Tyler Adams': ('ADAMS', 4, L('short', '#1a1410', '#a06a48', expr='grin')),
   'Malik Tillman': ('TILLMAN', 17, L('short', '#1a1410', '#b07850', beard='goatee', expr='smile'), 'TORCH'),
   'Christian Pulisic': ('PULISIC', 10, L('short', '#3a2418', '#e8c0a0', beard='short', expr='calm', brow='thick'), 'BALDEAGLE'),
   'Haji Wright': ('WRIGHT', 19, L('short', '#141010', '#6a4028', expr='smile'), 'QUILT'),
   'Folarin Balogun': ('BALOGUN', 9, L('short', '#141010', '#5a3420', beard='goatee', expr='grin'), 'RAPTOR')}},
 'MEX': {'folder': 'Mexico', 'captain': 'Luis Romo', 'pos': {'Gilberto Mora': 'FW', 'Luis Romo': 'DF'}, 'header': """    id: 'MEX', name: 'MEXICO', shortName: 'MEX',
    kit: { shirt: '#0e6038', shirtDark: '#083c22', shorts: '#0a3a22', socks: '#0e6038',
           gkShirt: '#d4f53c', gkDark: '#8aa820', number: '#ffffff', hud: '#40b070',
           emblem: 'disc', emblemColor: '#c8102e', cuff: '#c8102e', stripe: '#ffffff', sockBand: '#c8102e' },
    away: { shirt: '#f1ece0', shirtDark: '#c4bca8', shorts: '#e2dccc', socks: '#f1ece0',
            gkShirt: '#d4f53c', gkDark: '#8aa820', number: '#0e6038', hud: '#f6f2e8',
            emblem: 'disc', emblemColor: '#0e6038', cuff: '#0e6038', stripe: '#c8102e', sockBand: '#0e6038' },
    skin: ['#e8c0a0', '#c89068', '#4a2a18'],
    hair: ['#1a1410', '#3a2418', '#6a4a30'],
    defaultFormation: '2-1-2',
    celebration: 'airplane',""", 'players': {
   'Luis Malag\u00f3n': ('MALAGON', 1, L('short', '#1a1410', '#d0a07a', beard='stubble', expr='calm')),
   'Ra\u00fal Rangel': ('RANGEL', 13, L('short', '#1a1410', '#c89068', expr='calm')),
   'Israel Reyes': ('REYES', 2, L('short', '#2a1a12', '#e8c0a0', expr='grin')),
   'Johan Felipe V\u00e1squez': ('VASQUEZ', 5, L('short', '#6a4a30', '#e8c0a0', beard='stubble', beard_color='#6a4a30', expr='calm')),
   'Luis Romo': ('ROMO', 7, L('short', '#141010', '#b07850', expr='calm', brow='thick')),
   'Jes\u00fas Gallardo': ('GALLARDO', 23, L('curlytop', '#141010', '#b07850', side='#141010', expr='calm')),
   'Marcel Ruiz': ('RUIZ', 6, L('short', '#8a6a40', '#f0d0b8', beard='stubble', beard_color='#8a6a40', expr='calm')),
   '\u00c1lvaro Fidalgo': ('FIDALGO', 8, L('short', '#1a1410', '#f0d0b8', expr='calm')),
   'Gilberto Mora': ('MORA', 14, L('short', '#141010', '#c89068', expr='calm', brow='thick'), 'SOMBRERO'),
   'Alexis Vega': ('VEGA', 10, L('buzz', '#1a1410', '#c89068', beard='short', expr='calm'), 'GOLDEAGLE'),
   'Roberto Alvarado': ('ALVARADO', 25, L('buzz', '#1a1410', '#e0b890', expr='calm'), 'TALAVERA'),
   'Juli\u00e1n Qui\u00f1ones': ('QUINONES', 11, L('curlytop', '#141010', '#4a2a18', side='#141010', beard='full', expr='grin'), 'MACUAHUITL')}},
}

def js(v):
    return json.dumps(v, ensure_ascii=True).replace('"', "'")
def look_js(d):
    return '{ ' + ', '.join('%s: %s' % (k, 'true' if v is True else js(v)) for k, v in d.items()) + ' }'

ALL_SPECIALS = ['COMET', 'ZIGZAG', 'PHOENIX', 'CANNON', 'SPLIT', 'DRILL', 'BANANA', 'VANISH', 'HOP', 'TORNADO']
SIGNATURE = ['WOLF', 'DRUM', 'EYE', 'FERRY', 'TB2', 'ROOSTER', 'TGV', 'GARGOYLE', 'GOLD', 'BAGUETTE', 'SUN', 'CONDOR', 'TANGO', 'JAGUAR', 'TAMBORIM', 'ARARA', 'WAVE', 'SHIELD', 'VESUVIO', 'VESPA', 'GONDOLA', 'TORO', 'CAPE', 'FLAMENCO', 'SPIRE', 'KATANA', 'KOI', 'SHURIKEN', 'KITSUNE', 'ATLAS', 'BERRAD', 'KOUMMYA', 'ZELLIGE', 'EAGLE', 'PYRAMID', 'SCARAB', 'KHOPESH', 'CHEETAH', 'CARPET', 'SAMOVAR', 'SHAHED', 'ADLER', 'AUTOBAHN', 'MASSKRUG', 'TANK', 'DOLPHIN', 'DORIC', 'HOPLITE', 'SIPHON', 'IBWOLF', 'GALO', 'AZULEJO', 'ESPADA', 'BALDEAGLE', 'TORCH', 'QUILT', 'RAPTOR', 'GOLDEAGLE', 'TALAVERA', 'SOMBRERO', 'MACUAHUITL', 'SIPAHI']   # signature shots (TUR, FRA, ARG, BRA, ITA, ESP, JPN) (set per player in the config, never handed out)

def unique_specials(final):
    """No two players in a team share a super shot. Outfield players keep their suggested shot when it is still
    free (starters first, then the bench by rating); the rest get the unused shots. Keepers get none: they have
    their own super saves, and 10 outfield players already use all 10 shots."""
    used, todo = set(), []
    for q in final:
        if q['pos'] == 'GK': q['special'] = '-'; continue
        sp = conv.convert(q)[2]
        if (sp in ALL_SPECIALS or sp in SIGNATURE) and sp not in used: q['special'] = sp; used.add(sp)
        else: todo.append(q)
    free = [s for s in ALL_SPECIALS if s not in used]
    for q in todo:
        q['special'] = free.pop(0) if free else '-'

def build(tid):
    T = TEAMS[tid]
    folder = os.path.join(ROOT, 'team manual scrap', T['folder'])
    raw = [pages.read_page(os.path.join(folder, f)) for f in sorted(os.listdir(folder)) if f.endswith('.html')]
    plist = []
    for r in raw:
        name = r['title'].split(' FM2')[0].strip()
        if name not in T['players']: raise SystemExit('%s: no config for %r' % (tid, name))
        cfg = T['players'][name]
        p = {'name': name, 'short': cfg[0], 'num': cfg[1], 'pos': game_pos(r['pos_hint'][0] if r['pos_hint'] else 'MC'),
             'source': r['url'], 'fm': r['fm']}
        if name in T.get('pos', {}): p['pos'] = T['pos'][name]           # position override (user's choice)
        if len(cfg) > 3: p['special'] = cfg[3]
        p['_look'] = cfg[2]
        stats, traits, special = conv.convert(p)
        p['_ovr'] = overall(stats, p['pos'])
        plist.append(p)
    nums = [p['num'] for p in plist]
    assert len(set(nums)) == len(nums), (tid, 'duplicate shirt numbers', nums)
    cap = next(p for p in plist if p['name'] == T['captain'])
    # starting six: best GK, 2 DF, 1 MF, 2 FW by overall; the captain always starts
    need = [('GK', 1), ('DF', 2), ('MF', 1), ('FW', 2)]
    starters = []
    for pos, n in need:
        forced = T.get('start', [])
        pool = sorted([p for p in plist if p['pos'] == pos], key=lambda p: (p['name'] not in forced, -p['_ovr']))
        pick = pool[:n]
        if cap['pos'] == pos and cap not in pick: pick = pick[:n - 1] + [cap]
        if len(pick) < n: raise SystemExit('%s: not enough %s' % (tid, pos))
        starters += pick
    order = {'GK': 0, 'DF': 1, 'MF': 2, 'FW': 3}
    bench = sorted([p for p in plist if p not in starters], key=lambda p: (order[p['pos']], -p['_ovr']))
    final = []
    for p in starters + bench:
        q = {k: v for k, v in p.items() if not k.startswith('_')}
        if p in starters: q['default'] = True
        if p is cap: q['captain'] = True
        q['_look'] = p['_look']; q['_ovr'] = p['_ovr']
        final.append(q)
    unique_specials(final)
    with open(os.path.join(ROOT, 'data', 'fm', tid + '.json'), 'w', encoding='utf-8') as f:
        json.dump([{k: v for k, v in q.items() if not k.startswith('_')} for q in final], f, ensure_ascii=False, indent=1)
    lines = []
    for q in final:
        stats, traits, special = conv.convert(q)
        line = conv.js_line(q, stats, traits, special).rstrip().rstrip(',')
        lines.append('      ' + line.lstrip()[:-1].rstrip() + ',\n        look: ' + look_js(q['_look']) + ' }')
        print('  %-3s %-14s %2d ovr %2d %s%s' % (q['pos'], q['short'], q['num'], q['_ovr'],
              'START' if q.get('default') else '', ' (C)' if q.get('captain') else ''))
    return ',\n'.join(lines)

def main():
    ids = sys.argv[1:] or list(TEAMS)
    path = os.path.join(ROOT, 'js', 'data', 'teams.js')
    s = open(path, encoding='utf-8').read()
    for tid in ids:
        print(tid)
        players = build(tid)
        m = re.search(r"\n  \{\n    id: '%s'.*?\n  \}" % tid, s, re.S)
        if m:          # existing team: replace only its players
            block = m.group(0)
            pm = re.search(r'players: \[\n.*?\n    \]', block, re.S)
            nb = block[:pm.start()] + 'players: [\n' + players + '\n    ]' + block[pm.end():]
            s = s[:m.start()] + nb + s[m.end():]
        else:          # new team: append to SKL.TEAMS
            nb = '\n  {\n' + TEAMS[tid]['header'] + '\n    players: [\n' + players + '\n    ]\n  }'
            i = s.index('\n];\n\nSKL.teamById')
            s = s[:i].rstrip() + ',' + nb + s[i:]
    open(path, 'w', encoding='utf-8').write(s)

if __name__ == '__main__':
    main()
