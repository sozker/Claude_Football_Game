#!/usr/bin/env python3
"""Convert Football Manager attributes (1-20) into Street Kick League stats (1-16).

Usage:
    python tools/fm_to_game.py data/fm/JPN.json

Input JSON: a list of players, e.g.
    [{"name": "Wataru Endo", "short": "ENDO", "num": 6, "pos": "MF",
      "captain": true, "default": true,
      "fm": {"pace": 12, "acceleration": 12, "finishing": 10, ...}}]

Any FM attribute may be missing; the formulas use whatever is present.
Prints one JavaScript player line per player, in the exact format used by
js/data/teams.js, plus a suggested special shot (which may be overridden).
"""
import json
import sys

FIELD_FORMULAS = {
    # game stat: [(fm attribute, weight), ...]
    'speed':    [('pace', 0.6), ('acceleration', 0.4)],
    'shoot':    [('finishing', 0.45), ('long_shots', 0.35), ('technique', 0.2)],
    'tackle':   [('tackling', 0.5), ('marking', 0.25), ('positioning', 0.25)],
    'pass':     [('passing', 0.55), ('vision', 0.3), ('technique', 0.15)],
    'strength': [('strength', 0.7), ('balance', 0.15), ('bravery', 0.15)],
    'stamina':  [('stamina', 0.6), ('natural_fitness', 0.25), ('work_rate', 0.15)],
}
GK_FORMULAS = {
    'speed':    [('pace', 0.4), ('acceleration', 0.3), ('agility', 0.3)],
    'shoot':    [('kicking', 0.7), ('long_shots', 0.3)],
    # for keepers "tackle" is shot-stopping (used in save chances)
    'tackle':   [('reflexes', 0.4), ('handling', 0.3), ('one_on_ones', 0.3)],
    'pass':     [('kicking', 0.4), ('passing', 0.35), ('throwing', 0.25)],
    'strength': [('aerial_reach', 0.4), ('strength', 0.3), ('command_of_area', 0.3)],
    'stamina':  [('stamina', 0.5), ('natural_fitness', 0.5)],
}
TRAIT_FORMULAS = {
    'obey':    [('teamwork', 0.5), ('work_rate', 0.25), ('determination', 0.25)],
    'aggro':   [('aggression', 0.7), ('bravery', 0.3)],
    # selfish: flair up, teamwork down (teamwork is inverted below)
    'selfish': [('flair', 0.5), ('inv_teamwork', 0.5)],
}


def to_game(v):
    """FM 1-20 -> game 1-16. International players mostly sit between FM 4 and 19,
    so that range is stretched over the game's scale (FM 19+ = 16, FM 3 or less = 1)."""
    return max(1, min(16, round(1 + (v - 3) * 15 / 16)))


def weighted(fm, parts, default=10.0):
    total = wsum = 0.0
    for key, w in parts:
        if key == 'inv_teamwork':
            val = 21 - fm['teamwork'] if 'teamwork' in fm else None
        else:
            val = fm.get(key)
        if val is None:
            continue
        total += float(val) * w
        wsum += w
    return total / wsum if wsum else default


def suggest_special(pos, fm, stats):
    if pos == 'GK':
        return 'CANNON' if stats['strength'] >= 13 else 'HOP'
    flair, longs = fm.get('flair', 10), fm.get('long_shots', 10)
    if stats['strength'] >= 14 and stats['shoot'] >= 10:
        return 'CANNON'
    if stats['speed'] >= 15:
        return 'ZIGZAG'
    if longs >= 16:
        return 'COMET'
    if flair >= 16 and stats['pass'] >= 14:
        return 'BANANA'
    if flair >= 15:
        return 'VANISH'
    if fm.get('technique', 10) >= 16:
        return 'TORNADO'
    if fm.get('jumping', fm.get('jumping_reach', 10)) >= 15:
        return 'DRILL'
    if pos == 'DF':
        return 'HOP' if stats['speed'] >= 12 else 'DRILL'
    if pos == 'MF':
        return 'SPLIT' if stats['pass'] >= 13 else 'PHOENIX'
    return 'COMET'


def convert(p):
    fm = {k.lower().replace(' ', '_').replace('-', '_'): v for k, v in p['fm'].items()}
    pos = p['pos']
    forms = GK_FORMULAS if pos == 'GK' else FIELD_FORMULAS
    stats = {k: to_game(weighted(fm, v)) for k, v in forms.items()}
    traits = {k: to_game(weighted(fm, v)) for k, v in TRAIT_FORMULAS.items()}
    special = p.get('special') or suggest_special(pos, fm, stats)
    return stats, traits, special


def js_line(p, stats, traits, special):
    s = stats
    t = traits
    extra = ''
    if p.get('default'):
        extra += ', default: true'
    if p.get('captain'):
        extra += ', captain: true'
    name = json.dumps(p['name'], ensure_ascii=True).replace('"', "'")
    short = json.dumps(p['short'].upper(), ensure_ascii=True).replace('"', "'")
    return ("      { name: %s, short: %s, num: %d, pos: '%s', "
            "stats: { speed: %d, shoot: %d, tackle: %d, pass: %d, strength: %d, stamina: %d }, "
            "traits: { obey: %d, aggro: %d, selfish: %d }, special: '%s'%s },"
            % (name, short, p['num'], p['pos'], s['speed'], s['shoot'], s['tackle'], s['pass'],
               s['strength'], s['stamina'], t['obey'], t['aggro'], t['selfish'], special, extra))


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    with open(sys.argv[1], encoding='utf-8') as f:
        players = json.load(f)
    for p in players:
        stats, traits, special = convert(p)
        missing = [k for k in ('pace', 'finishing', 'passing', 'strength', 'stamina', 'teamwork')
                   if k not in {x.lower() for x in p['fm']}]
        print(js_line(p, stats, traits, special))
        if missing and p['pos'] != 'GK':
            print('      // ^ %s: missing FM attributes %s (defaults used)' % (p['name'], ', '.join(missing)),
                  file=sys.stderr)


if __name__ == '__main__':
    main()
