"""Vektordaten fuer den Nahbereich (Strassen, Schienen, Hecken, Mauern, Flaechen, Laternen) -> ../data/detail.txt. Aufruf aus dem Datenordner."""
import sys, os, gzip, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from collections import Counter
from shapely.ops import substring
OUT = sys.argv[1]; Q = .2                 # Rasterweite der Koordinaten in Metern
ROAD = dict(motorway=0, trunk=1, primary=2, secondary=3, tertiary=4, residential=5, unclassified=6, living_street=7, service=8, unknown=8, pedestrian=9, cycleway=10, footway=11, path=12, bridleway=12, steps=13, track=14)
AREA = dict(grass=40, village_green=40, flowerbed=41, pitch=43, plaza=44, pedestrian=44); BAR = dict(hedge=30, wall=31, retaining_wall=31, fence=32)
items = []                                # (Art, Merkmale, Punkte)
def line(kind, fl, g, tol=.35):
    for q in ([g] if g.geom_type == 'LineString' else [t for t in getattr(g, 'geoms', []) if t.geom_type == 'LineString']):
        c = np.array(q.simplify(tol).coords)[:, :2]
        for i in range(0, max(len(c) - 1, 1), 200): items.append((kind, fl, c[i:i + 201]))
def area(kind, g, least=30):
    for p in polys(g):
        s = p.simplify(.4)
        if p.area < least or s.is_empty or s.geom_type != 'Polygon': continue
        c = np.array(s.exterior.coords)[:-1, :2]                # Loecher entfallen: was darin liegt, wird spaeter darueber gezeichnet
        if 3 <= len(c) <= 250 and not any(shapely.Polygon(h).area > .3 * p.area for h in p.interiors): items.append((kind, 0, c))
bg = load('building', ['class'])[1]; cen = shapely.get_coordinates(shapely.centroid(bg)); dens = np.histogram2d(cen[:, 0], cen[:, 1], (205, 282), [[-H, H], [-H, HN]])[0]
def urban(p):
    i, j = int((p.x + H) / 100), int((p.y + H) / 100); return 0 <= i < 205 and 0 <= j < 282 and dens[max(i - 1, 0):i + 2, max(j - 1, 0):j + 2].sum() > 14
seg, sg = load('segment', ['subtype', 'class', 'road_flags', 'rail_flags', 'access_restrictions'])
main = []
for o, g in zip(seg, sg):
    if g.geom_type != 'LineString' or o['subtype'] == 'water': continue
    k = ROAD.get(o['class'], 8) if o['subtype'] == 'road' else 20 if o['class'] == 'standard_gauge' else 21
    one = any(r['access_type'] == 'denied' and (r.get('when') or {}).get('heading') == 'backward' and not (r['when'].get('mode')) for r in o['access_restrictions'] or [])
    fl = one | 2 * urban(g.interpolate(.5, normalized=True)); a = 0.
    for u, w in sorted(sum((flag_ranges(o[f], n) for f in ('road_flags', 'rail_flags') for n in ('is_tunnel', 'is_bridge')), [])) + [(1., 1.)]:
        if u > a + 1e-6: line(k, fl, g if (a, u) == (0., 1.) else substring(g, a, u, normalized=True))
        a = max(a, w)
    if k <= 4: main.append(g)
inf, ig = load('infrastructure', ['class', 'subtype']); tree = shapely.STRtree(main)
for o, g in zip(inf, ig):
    c = o['class']
    if c in BAR and 'Polygon' not in g.geom_type: line(BAR[c], 0, g)
    elif c in BAR: line(BAR[c], 0, g.boundary)
    elif c == 'parking' and 'olygon' in g.geom_type: area(45, g, 150)
    elif c == 'fountain' and 'olygon' in g.geom_type: area(42, g, 4)
    elif c == 'street_lamp' and g.geom_type == 'Point': items.append((50, 0, np.array(g.coords)[:, :2]))
    elif c == 'crossing' and g.geom_type == 'Point':            # Fussgaengerfurt quer zur naechsten Hauptstrasse
        m = main[tree.nearest(g)]; s = m.project(g)
        if m.distance(g) < 2: p, q = (np.array(m.interpolate(max(0, s + d)).coords[0]) for d in (-2, 2)); t = (q - p) / max(np.hypot(*(q - p)), .1); z = np.array(g.coords[0][:2]); n = np.array([-t[1], t[0]]) * 4.5; items.append((15, 0, np.array([z - n, z + n])))
for o, g in zip(*load('land_use', ['class', 'subtype'])):
    if o['class'] in AREA and 'olygon' in g.geom_type: area(AREA[o['class']], g)
area(44, HOF)
for o, g in zip(*load('water', ['class', 'subtype'])):
    if 'olygon' in g.geom_type and o['class'] != 'swimming_pool' and g.area < 30000: area(42, g, 6)
inside = lambda x, y, m: (np.abs(x) < H - m) & (y > m - H) & (y < HN - m)
items = [i for i in items if inside(*i[2].T, 5).all() and (len(i[2]) > 1 or i[0] == 50)]
items.sort(key=lambda i: (int((i[2][0, 1] + H) // 640), int((i[2][0, 0] + H) // 640), i[0]))
pts = [np.round(i[2] / Q).astype(int) for i in items]; first = np.array([p[0] for p in pts]); d = np.vstack([np.diff(p, axis=0) for p in pts])
assert abs(d).max() < 32767
buf = np.array([len(items), len(d)], '<u4').tobytes() + first[:, 0].astype('<i4').tobytes() + first[:, 1].astype('<i4').tobytes() + d[:, 0].astype('<i2').tobytes() + d[:, 1].astype('<i2').tobytes() + bytes(i[0] for i in items) + bytes(i[1] for i in items) + bytes(len(p) for p in pts)
open(f'{OUT}/detail.txt', 'wb').write(base64.b64encode(gzip.compress(buf, 9)))
print(len(items), 'Objekte', len(d), 'Punkte', len(buf) >> 10, 'KB roh', os.path.getsize(f'{OUT}/detail.txt') >> 10, 'KB'); print(sorted(Counter(i[0] for i in items).items()))
