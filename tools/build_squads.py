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
   'Zion Suzuki': ('SUZUKI', 1, L('buzz', '#141018', '#8a5a3c', expr='fierce'), 'CANNON'),
   'Kosei Tani': ('TANI', 12, L('short', '#141018', expr='calm')),
   'Takehiro Tomiyasu': ('TOMIYASU', 22, L('quiff', '#141018', expr='fierce'), 'DRILL'),
   'Hiroki Ito': ('H.ITO', 21, L('spiky', '#141018', expr='fierce'), 'COMET'),
   'Tsuyoshi Watanabe': ('WATANABE', 4, L('short', '#141018', beard='stubble', expr='fierce')),
   'Gotoku Sakai': ('SAKAI', 2, L('short', '#2a1e16', '#f2d0b0', expr='fierce')),
   'Kaishu Sano': ('SANO', 13, L('buzz', '#141018', expr='grit', wrist=True)),
   'Daichi Kamada': ('KAMADA', 15, L('wavy', '#3a2a20', expr='calm'), 'SPLIT'),
   'Takefusa Kubo': ('KUBO', 20, L('fringe', '#1a1210', expr='grin'), 'KITSUNE'),
   'Kaoru Mitoma': ('MITOMA', 7, L('swept', '#141018', expr='calm'), 'KATANA'),
   'Ritsu Doan': ('DOAN', 10, L('spiky', '#5a3a22', expr='grin'), 'SHURIKEN'),
   'Ayase Ueda': ('UEDA', 18, L('quiff', '#141018', expr='fierce'), 'KOI')}},
 'TUR': {'folder': 'Turkey', 'captain': 'Hakan \u00c7alhano\u011flu',
         'pos': {'Arda G\u00fcler': 'FW'}, 'start': ['Arda G\u00fcler'],   # user's choice: G\u00fcler up front, always starts
         'players': {
   'U\u011furcan \u00c7ak\u0131r': ('\u00c7AKIR', 1, L('fade', '#1a1210', '#d0a07a', beard='stubble', expr='calm', face={'jaw': 0.92, 'chin': 0.4, 'nose': 1.15, 'stub': 0.3}, beard_x=[[3.0, 4.05, 5.8, 4.05, 0.3, 'd'], [3.4, 6.9, 4.9, 7.0, 0.75, 'd']]), 'CANNON'),
   'Berke \u00d6zer': ('\u00d6ZER', 12, L('fade', '#1e1410', '#e4bc9c', beard='stubble', expr='calm', face={'jaw': 0.9, 'chin': 0.5, 'nose': 1.1, 'stub': 0.15})),
   'Abd\u00fclkerim Bardakc\u0131': ('BARDAKCI', 14, L('fade', '#4a3020', '#dca880', beard='short', expr='smile', face={'jaw': 1.1}), 'DRILL'),
   'Ozan Kabak': ('KABAK', 15, L('curlytop', '#141010', '#b88058', side='#1a1412', beard='stubble', expr='calm', wrist=True, brow='thick', face={'jaw': 1.1, 'head': 1.03, 'nose': 1.2, 'stub': 0.35})),
   'Ferdi Kad\u0131o\u011flu': ('KADIO\u011eLU', 20, L('longwavy', '#3a2418', '#e4b894', beard='short', expr='smile', face={'chin': 0.3, 'nose': 1.1}), 'ZIGZAG'),
   'Zeki \u00c7elik': ('\u00c7ELIK', 2, L('short', '#141010', '#c89670', beard='stubble', expr='calm', brow='thick', face={'chin': 0.4, 'nose': 1.25, 'stub': 0.45}), 'HOP'),
   'Hakan \u00c7alhano\u011flu': ('\u00c7ALHANO\u011eLU', 10, L('receding', '#2a1a12', '#d0a07a', beard='short', expr='smile', face={'chin': 0.5, 'jaw': 0.95, 'nose': 1.15, 'ear': 1.15}), 'BANANA'),
   'Orkun K\u00f6k\u00e7\u00fc': ('K\u00d6K\u00c7\u00dc', 6, L('quiff', '#3a2418', '#ecc6a6', beard='thick', beard_color='#8a4422', brow='thick', expr='calm', face={'jaw': 1.05}), 'SPLIT'),
   'Arda G\u00fcler': ('G\u00dcLER', 8, L('sidepart', '#4a2c18', '#ecc8a8', expr='smile', face={'chin': -0.2, 'nose': 0.9, 'eye': 1.05}), 'WOLF'),
   'Kenan Y\u0131ld\u0131z': ('YILDIZ', 19, L('swept', '#5a3a22', '#f0d4bc', expr='calm', face={'chin': 0.5, 'jaw': 0.95, 'nose': 1.1}), 'DRUM'),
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
   'Emiliano Mart\u00ednez': ('E.MART\u00cdNEZ', 23, L('short', '#2a1a12', beard='full', expr='shout')),
   'Juan Musso': ('MUSSO', 12, L('short', '#2a1a12', beard='stubble', expr='calm')),
   'Cristian Romero': ('ROMERO', 13, L('buzz', '#1e1410', '#d8a882', beard='full', expr='grit', wrist=True)),
   'Lisandro Mart\u00ednez': ('LISANDRO', 25, L('short', '#1e1410', beard='short', expr='fierce')),
   'Juan Foyth': ('FOYTH', 2, L('wavy', '#2a1a12', beard='stubble', expr='calm')),
   'Nicol\u00e1s Tagliafico': ('TAGLIAFICO', 3, L('swept', '#2a1a12', beard='full', expr='fierce')),
   'Alexis Mac Allister': ('MAC ALLISTER', 20, L('curly', '#b0703a', '#f2cdb0', beard='stubble', expr='calm')),
   'Enzo Fern\u00e1ndez': ('ENZO', 24, L('quiff', '#2a1a12', beard='stubble', expr='grit')),
   'Nico Paz': ('PAZ', 18, L('swept', '#2a1a12', expr='calm')),
   'Lionel Messi': ('MESSI', 10, L('swept', '#3a2418', beard='full', expr='calm'), 'SUN'),
   'Lautaro Mart\u00ednez': ('LAUTARO', 22, L('short', '#1e1410', beard='short', expr='grit'), 'CONDOR'),
   'Gianluca Prestianni': ('PRESTIANNI', 7, L('curly', '#1e1410', expr='grin'), 'TANGO')}},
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
   'Alisson': ('ALISSON', 1, L('swept', '#2a1a12', '#e8b890', beard='full', expr='calm')),
   'Ederson': ('EDERSON', 23, L('buzz', '#141010', '#c89064', beard='full', expr='fierce', wrist=True)),
   'Marquinhos': ('MARQUINHOS', 4, L('short', '#141010', '#c08a60', beard='stubble', expr='fierce')),
   'Gabriel': ('GABRIEL', 3, L('buzz', '#141010', '#a87048', beard='short', expr='grit')),
   'Wesley': ('WESLEY', 2, L('buzz', '#141010', '#6a4430', expr='grin')),
   'Carlos Augusto': ('C.AUGUSTO', 16, L('short', '#141010', '#a87048', beard='stubble', expr='calm')),
   'Bruno Guimar\u00e3es': ('GUIMAR\u00c3ES', 5, L('short', '#1e1410', '#d8a878', beard='short', expr='fierce')),
   '\u00c9derson': ('\u00c9DERSON', 15, L('buzz', '#141010', '#7a4e34', beard='stubble', expr='calm')),
   'Vin\u00edcius J\u00fanior': ('VIN\u00cdCIUS', 7, L('curlytop', '#141010', '#6a4430', side='#141010', expr='grin'), 'JAGUAR'),
   'Raphinha': ('RAPHINHA', 11, L('wavy', '#2a1a12', '#c08a60', beard='stubble', expr='grin'), 'TAMBORIM'),
   'Rodrygo': ('RODRYGO', 10, L('quiff', '#141010', '#8a5a3c', expr='calm'), 'ARARA'),
   'Jo\u00e3o Pedro': ('JO\u00c3O PEDRO', 9, L('buzz', '#141010', '#7a4e34', beard='stubble', expr='grin'), 'WAVE')}},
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
   'Mike Maignan': ('MAIGNAN', 16, L('buzz', '#141010', '#6a4430', beard='short', expr='fierce')),
   'Lucas Chevalier': ('CHEVALIER', 1, L('short', '#3a2a1e', '#f0c8a8', expr='calm')),
   'William Saliba': ('SALIBA', 17, L('buzz', '#141010', '#5e3c28', beard='stubble', expr='calm')),
   'Dayot Upamecano': ('UPAMECANO', 4, L('buzz', '#141010', '#4e3020', beard='short', expr='grit', wrist=True)),
   'Jules Kound\u00e9': ('KOUND\u00c9', 5, L('curlytop', '#141010', '#7a4e34', side='#141010', expr='calm')),
   'Th\u00e9o Hern\u00e1ndez': ('HERN\u00c1NDEZ', 22, L('swept', '#2a1a12', '#e8b890', beard='full', expr='fierce')),
   'Boubacar Kamara': ('KAMARA', 6, L('buzz', '#141010', '#5e3c28', beard='stubble', expr='calm')),
   'Manu Kon\u00e9': ('KON\u00c9', 8, L('curly', '#141010', '#5e3c28', expr='grin')),
   'Kylian Mbapp\u00e9': ('MBAPP\u00c9', 10, L('buzz', '#141010', '#7a4e34', expr='grin'), 'ROOSTER'),
   'Ousmane Demb\u00e9l\u00e9': ('DEMB\u00c9L\u00c9', 11, L('curlytop', '#141010', '#4e3020', side='#141010', beard='stubble', expr='grin'), 'GARGOYLE'),
   'Marcus Thuram': ('THURAM', 15, L('buzz', '#141010', '#6a4430', beard='short', expr='fierce'), 'GOLD'),
   'Michael Olise': ('OLISE', 7, L('curly', '#141010', '#5e3c28', expr='calm'), 'TGV')}},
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
   'Gianluigi Donnarumma': ('DONNARUMMA', 1, L('short', '#1e1410', '#e8b890', beard='short', expr='calm')),
   'Marco Carnesecchi': ('CARNESECCHI', 12, L('swept', '#2a1a12', beard='stubble', expr='calm')),
   'Alessandro Bastoni': ('BASTONI', 23, L('swept', '#3a2418', beard='short', expr='fierce')),
   'Giovanni Di Lorenzo': ('DI LORENZO', 2, L('short', '#3a2418', beard='stubble', expr='calm')),
   'Gianluca Mancini': ('MANCINI', 5, L('short', '#1e1410', beard='full', expr='grit', wrist=True)),
   'Federico Dimarco': ('DIMARCO', 3, L('buzz', '#2a1a12', beard='stubble', expr='grin')),
   'Nicol\u00f2 Barella': ('BARELLA', 18, L('quiff', '#1e1410', beard='short', expr='grit')),
   'Sandro Tonali': ('TONALI', 8, L('long', '#2a1a12', beard='short', expr='fierce')),
   'Nicol\u00f2 Zaniolo': ('ZANIOLO', 20, L('buzz', '#2a1a12', beard='full', expr='fierce'), 'SHIELD'),
   'Matteo Politano': ('POLITANO', 7, L('short', '#1e1410', beard='short', expr='grin'), 'VESPA'),
   'Mattia Zaccagni': ('ZACCAGNI', 9, L('short', '#2a1a12', beard='full', expr='calm'), 'GONDOLA'),
   'Mateo Retegui': ('RETEGUI', 19, L('buzz', '#1e1410', beard='short', expr='fierce'), 'VESUVIO')}},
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
   'Unai Sim\u00f3n': ('SIM\u00d3N', 23, L('short', '#2a1a12', beard='full', expr='calm')),
   'David Raya': ('RAYA', 1, L('buzz', '#1e1410', beard='stubble', expr='fierce')),
   'Pau Cubars\u00ed': ('CUBARS\u00cd', 5, L('swept', '#2a1a12', expr='calm')),
   'Eric Garc\u00eda': ('GARC\u00cdA', 4, L('short', '#3a2418', beard='stubble', expr='calm')),
   'Marc Cucurella': ('CUCURELLA', 24, L('curly', '#2a1a12', beard='short', expr='grin', wrist=True)),
   'Marcos Llorente': ('LLORENTE', 14, L('swept', '#5a3a22', beard='stubble', expr='fierce')),
   'Pedri': ('PEDRI', 20, L('fringe', '#2a1a12', expr='calm')),
   'Dani Olmo': ('OLMO', 10, L('quiff', '#2a1a12', beard='stubble', expr='grin'), 'SPIRE'),
   'Ferm\u00edn': ('FERM\u00cdN', 16, L('curly', '#2a1a12', expr='grin')),
   'Lamine Yamal': ('YAMAL', 19, L('curlytop', '#141010', '#a87048', side='#141010', expr='grin'), 'TORO'),
   'Nico Williams': ('N.WILLIAMS', 17, L('quiff', '#141010', '#5e3c28', expr='grin'), 'FLAMENCO'),
   'Mikel Oyarz\u00e1bal': ('OYARZ\u00c1BAL', 21, L('short', '#3a2418', beard='stubble', expr='fierce'), 'CAPE')}},
}

def js(v):
    return json.dumps(v, ensure_ascii=True).replace('"', "'")
def look_js(d):
    return '{ ' + ', '.join('%s: %s' % (k, 'true' if v is True else js(v)) for k, v in d.items()) + ' }'

ALL_SPECIALS = ['COMET', 'ZIGZAG', 'PHOENIX', 'CANNON', 'SPLIT', 'DRILL', 'BANANA', 'VANISH', 'HOP', 'TORNADO']
SIGNATURE = ['WOLF', 'DRUM', 'EYE', 'FERRY', 'ROOSTER', 'TGV', 'GARGOYLE', 'GOLD', 'SUN', 'CONDOR', 'TANGO', 'JAGUAR', 'TAMBORIM', 'ARARA', 'WAVE', 'SHIELD', 'VESUVIO', 'VESPA', 'GONDOLA', 'TORO', 'CAPE', 'FLAMENCO', 'SPIRE', 'KATANA', 'KOI', 'SHURIKEN', 'KITSUNE']   # signature shots (TUR, FRA, ARG, BRA, ITA, ESP, JPN) (set per player in the config, never handed out)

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
