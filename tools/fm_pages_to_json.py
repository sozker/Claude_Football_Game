"""Read FM player pages saved by hand from fminside.net (Ctrl+S, .html) and print their attributes.

Usage:  python tools/fm_pages_to_json.py "team manual scrap/England" out.json
Writes a list of {file, title, url, pos_hint, n, fm:{attribute: 1-20}} for building data/fm/<TEAM>.json.
The saved pages are only read as data; they stay out of git (see .gitignore).
"""
import re, sys, json, glob, html, os

def read_page(path):
    s = open(path, encoding='utf-8', errors='replace').read()
    attrs = {}
    for m in re.finditer(r'data-player-stat-name="([^"]+)".*?data-profile-value="(\d+)"', s, re.S):
        k = html.unescape(m.group(1)).lower().replace(' ', '_').replace('-', '_')
        if '(' not in k:
            attrs.setdefault(k, int(m.group(2)))
    title = re.search(r'<title>(.*?)</title>', s, re.S)
    canon = re.search(r'<link rel="canonical" href="([^"]+)"', s) or re.search(r'property="og:url" content="([^"]+)"', s)
    pos = re.findall(r'(?i)position[s]?</[^>]+>\s*<[^>]+>([^<]{1,40})<', s)[:3]
    return {'file': os.path.basename(path), 'title': html.unescape(title.group(1).strip()) if title else '',
            'url': canon.group(1) if canon else '', 'pos_hint': pos, 'n': len(attrs), 'fm': attrs}

if __name__ == '__main__':
    out = [read_page(f) for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.html')))]
    json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for p in out:
        print(p['n'], p['title'][:45], p['pos_hint'])
