"""Gelaende, Gebaeude, Baeume, Bruecken, Laternen, Ortsnamen -> ../data/. Aufruf aus dem Datenordner."""
import sys, os, json, gzip, base64, struct, re, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
from collections import defaultdict
OUT = sys.argv[1]; rng = np.random.default_rng(7)
gz = lambda n, b: (open(f'{OUT}/{n}', 'wb').write(base64.b64encode(gzip.compress(bytes(b), 9))), print(n, os.path.getsize(f'{OUT}/{n}') // 1024, 'KB', flush=True))

N = 2048
def mask(geoms, n=N):
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); k = n / (2 * H)
    for g in geoms:
        for p in polys(g):
            d.polygon([((x + H) * k, (H - y) * k) for x, y in p.exterior.coords], fill=255)
            for h in p.interiors: d.polygon([((x + H) * k, (H - y) * k) for x, y in h.coords], fill=0)
    return np.asarray(im) / 255.
def lines(items, n=N):
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); k = n / (2 * H)
    for g, w in items: d.line([((x + H) * k, (H - y) * k) for x, y in g.coords], fill=255, width=max(1, round(w * k)))
    return np.asarray(im) / 255.

land, lg = load('land', ['class', 'subtype', 'elevation']); water, wg = load('water', ['class', 'subtype'])
seg, sg = load('segment', ['subtype', 'class', 'road_flags', 'rail_flags', 'width_rules'])
B, bg = load('building', ['id', 'names', 'height', 'min_height', 'num_floors', 'class', 'subtype', 'has_parts', 'roof_shape', 'roof_color', 'facade_color', 'sources', 'is_underground'])
P, pg = load('building_part', ['building_id', 'height', 'min_height', 'num_floors', 'roof_shape', 'roof_height', 'roof_color', 'facade_color', 'is_underground'])

# --- Gelaende: Oberflaechenmodell -> Boden (Gebaeude/Wald herausrechnen) ---
dsm = np.load('d/dcop.npy').astype(float)
forest = mask([g for o, g in zip(land, lg) if o['class'] in ('forest', 'wood')])
bmask = nd.uniform_filter((mask(bg) > 0).astype(float), 9)
opened = nd.gaussian_filter(nd.grey_opening(dsm, 7), 1.6)
f_soft = nd.gaussian_filter(forest, 2.0)
w = np.clip(bmask * 5, 0, 1) * (1 - f_soft)
dtm = nd.gaussian_filter(dsm, 1) * (1 - w) + opened * w - 14 * f_soft
yy, xx = np.mgrid[0:N, 0:N]
for o, g in zip(land, lg):      # kartierte Gipfelhoehen: das 30-m-Modell kappt Kuppen
    if o['class'] == 'peak' and o['elevation'] and max(abs(g.x), abs(g.y)) < H - 300:
        i, j = (H - g.y) / 10 - .5, (g.x + H) / 10 - .5; e = o['elevation'] - dtm[int(i), int(j)]
        if 0 < e < 45: dtm += e * np.exp(-((yy - i) ** 2 + (xx - j) ** 2) / 2 / 11 ** 2); print('Gipfel', o['elevation'], round(e, 1))
wm = mask([g for o, g in zip(water, wg) if o['subtype'] in ('river', 'lake', 'canal', 'reservoir') or o['class'] in ('water', 'lake', 'river', 'reservoir')])
lab, nl = nd.label(wm > 0)
for i, s in enumerate(nd.find_objects(lab), 1):     # Seen eben, Fluesse lokal geglaettet
    m = lab[s] == i
    if m.sum() < 900: dtm[s][m] = np.percentile(dtm[s][m], 20)
river = nd.gaussian_filter(dtm * wm, 12) / np.maximum(nd.gaussian_filter(wm, 12), 1e-3)
big = np.isin(lab, [i for i in range(1, nl + 1) if (lab == i).sum() >= 900]) if nl < 3000 else wm > 0
bs = nd.gaussian_filter(big.astype(float), 1.2); dtm = dtm * (1 - bs) + (np.minimum(river, dtm + 3) - 1.5) * bs
road_cut = lines([(g, 22 if o['class'] in ('motorway', 'trunk') else 14) for o, g in zip(seg, sg)
                  if g.geom_type == 'LineString' and o['class'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'standard_gauge') and not flag_ranges(o['road_flags'], 'is_tunnel') and not flag_ranges(o['rail_flags'], 'is_tunnel')])
canopy = np.clip(nd.gaussian_filter(forest * (1 - road_cut), .6) * 1.15, 0, 1) * (forest > 0)
q = lambda a: np.round(a).astype(np.int32)
hq = q(dtm * 10); d = np.diff(hq, axis=1, prepend=0).astype(np.int16)     # Dezimeter, zeilenweise Differenz
gz('height.txt', d.astype('<i2').tobytes())
gz('far.txt', np.diff(q(np.load('d/dfar.npy') * 10), axis=1, prepend=0).astype('<i2').tobytes())
def ground(x, y): return nd.map_coordinates(dtm, [(H - np.asarray(y)) / 10 - .5, (np.asarray(x) + H) / 10 - .5], order=1, mode='nearest')
for n, lo, la in [('Schlossplatz', 9.18, 48.7786), ('Birkenkopf', 9.1316, 48.7647), ('Fernsehturm', 9.1903, 48.755), ('Grabkapelle', 9.269, 48.7822), ('Neckar', 9.2165, 48.801)]:
    x, y = T.transform(lo, la); print(n, ground([x - CX], [y - CY]).round(1))

# --- Gebaeude ---
LM = [(17, -1587, 25), (1161, -711, 30), (2331, 375, 12), (5782, 1352, 20), (3222, 2025, 25), (3086, 2478, 150), (2177, 2034, 40), (-1386, 3912, 12),
      (-916, 918, 12), (-511, 2236, 25), (-2764, 7129, 30), (2173, 5043, 6), (6749, 5152, 12), (-887, 738, 30), (-886, 555, 5), (-773, 772, 18)]   # eigene 3D-Modelle in js/landmarks.js
KEEP = re.compile('Molly|SCHARR|Kunst-Turn|Carl Benz')
parts = defaultdict(list)
for o, g in zip(P, pg): parts[o['building_id']].append((o, g))
def hexc(c):
    m = re.fullmatch('#?([0-9a-fA-F]{6})', c or ''); 
    return tuple(int(m[1][i:i + 2], 16) for i in (0, 2, 4)) if m else {'white': (235, 232, 225), 'red': (150, 70, 55), 'grey': (140, 140, 138), 'gray': (140, 140, 138), 'black': (55, 55, 58), 'brown': (110, 75, 58), 'yellow': (222, 200, 140), 'beige': (222, 208, 180)}.get(c)
FL = {'garage': 1, 'garages': 1, 'carport': 1, 'shed': 1, 'allotment_house': 1, 'hut': 1, 'greenhouse': 1, 'kiosk': 1, 'house': 2, 'detached': 2, 'semidetached_house': 2, 'terrace': 2, 'bungalow': 1, 'apartments': 4, 'residential': 3, 'office': 5, 'commercial': 3, 'retail': 2, 'industrial': 2, 'warehouse': 2, 'school': 3, 'university': 4, 'hospital': 5, 'church': 5}
SMALL = {'garage', 'garages', 'carport', 'shed', 'allotment_house', 'hut', 'greenhouse', 'kiosk', 'service', 'shelter', 'toilets'}
items = []; cen = shapely.get_coordinates(shapely.centroid(bg)); area = shapely.area(bg)
def total(o):
    fl = o['num_floors']; h = o['height']
    ml = any(s['dataset'].startswith('Microsoft') and 'height' in s['property'] or s['dataset'].startswith('Microsoft') for s in o.get('sources') or [])
    if h and ml: h = float(np.interp(h, [2, 5.2, 6.4, 7.9, 10.3, 12.1, 13, 17], [2.5, 4.6, 8.8, 12, 15.5, 18.5, 22, 28]))   # ML-Hoehen sind flach geschaetzt; an Geschosszahlen kalibriert
    if fl and (not h or ml): h = fl * 3.1 + (0 if o['roof_shape'] == 'flat' or fl > 6 else 2.5)
    return h
hs = np.array([total(o) or 0 for o in B]); small = np.array([o['class'] in SMALL or a < 45 for o, a in zip(B, area)])
known = np.flatnonzero((hs > 0) & ~small); tree = cKDTree(np.c_[cen[known], np.log(area[known]) * 60])
_, nb = tree.query(np.c_[cen, np.log(np.maximum(area, 1)) * 60], k=7, workers=-1); guess = np.median(hs[known][nb], axis=1)
rgb = np.load('d/rgb.npy').astype(float)
def add(g, o, h, mn, shape, rh, cls, a, seed):
    r = shapely.minimum_rotated_rectangle(g)
    if r.geom_type != 'Polygon': return
    c = np.array(r.exterior.coords); e, f = c[1] - c[0], c[2] - c[1]; L, W_ = np.hypot(*e), np.hypot(*f)
    if L < W_: L, W_, e = W_, L, f
    rect = a / max(L * W_, 1); ang = math.atan2(e[1], e[0]) % math.pi
    if shape is None:
        if cls in SMALL or a < 45 or W_ > 19 or h > 24 or cls in ('industrial', 'retail', 'office', 'commercial', 'school', 'parking', 'roof', 'warehouse', 'sports_hall', 'kindergarten', 'university', 'hospital'): shape = 'flat'
        elif cls == 'church': shape = 'gabled'
        else: shape = 'gabled' if rng.random() < .85 else 'hipped'
    t = {'flat': 0, 'gabled': 1, 'half_hipped': 1, 'saltbox': 1, 'gambrel': 1, 'round': 1, 'mansard': 3, 'hipped': 2, 'pyramidal': 4, 'dome': 5, 'onion': 5, 'skillion': 0, 'sawtooth': 0}.get(shape, 0)
    if t == 2 and rect < .8: t = 1
    if t == 1 and rect < .5: t = 3
    if t == 0: rh = 0
    elif not rh: rh = {1: min(W_ * .42, 6 if cls != 'church' else 12), 2: min(W_ * .38, 5), 3: 3.2, 4: min(W_ * (1.6 if h > 25 else .5), 18), 5: W_ * .5}[t]
    rh = min(rh, h - mn - .5) if h - mn > 1 else 0
    # Farben
    rc, fc = hexc(o.get('roof_color')), hexc(o.get('facade_color'))
    if not rc:
        if t in (1, 2, 3, 4): rc = [(142, 72, 52), (128, 62, 46), (150, 84, 60), (112, 62, 50), (98, 72, 62), (84, 78, 76)][rng.choice(6, p=[.27, .23, .18, .14, .1, .08])]
        else:
            rc = [(150, 148, 142), (122, 122, 120), (170, 166, 158), (112, 122, 92), (98, 98, 100)][rng.choice(5, p=[.3, .25, .15, .18, .12])]
            if a > 900:
                q_ = g.representative_point(); i, j = int((H - q_.y) / 10), int((q_.x + H) / 10)
                if 0 <= i < N and 0 <= j < N: rc = np.clip((rgb[:, i, j] / 255) ** .7 * 255 * 1.12, 0, 245)
        if t == 5: rc = (108, 140, 124)
    else:      # knallige Kartierfarben daempfen
        m_ = sum(rc) / 3; rc = tuple(m_ + (v - m_) * .55 for v in rc) if max(rc) - min(rc) > 90 else rc
    if rc[0] > rc[1] + 40 and rc[2] > rc[1] + 25: rc = (128, 122, 120)
    if cls == 'castle' and rc[0] < rc[2] + 50: rc = (118, 122, 120)
    if fc: m_ = sum(fc) / 3; fc = tuple(m_ + (v - m_) * .5 for v in fc) if max(fc) - min(fc) > 90 else fc
    else:
        pal = [(232, 226, 212), (222, 208, 182), (240, 238, 232), (214, 196, 170), (200, 192, 180), (226, 206, 160), (206, 176, 150)]
        fc = pal[rng.integers(7)] if cls not in ('industrial', 'warehouse', 'office', 'commercial', 'parking') else [(196, 196, 194), (222, 222, 220), (160, 166, 172), (206, 200, 190)][rng.integers(4)]
        if cls == 'church' or cls == 'castle': fc = (196, 172, 136)
    for q_ in polys(g):
        stack = [q_]
        while stack:      # Innenhoefe: am Loch entlang teilen, dann genuegen einfache Ringe
            s = stack.pop()
            ho = [k for k in s.interiors if shapely.Polygon(k).area > 25]
            if ho and len(stack) < 60:
                hx = shapely.Polygon(ho[0]).centroid.x; x0, y0, x1, y1 = s.bounds
                stack += polys(s & shapely.box(x0 - 1, y0 - 1, hx, y1 + 1)) + polys(s & shapely.box(hx, y0 - 1, x1 + 1, y1 + 1)); continue
            v = np.array(shapely.Polygon(s.exterior).simplify(.35 if a > 60 else .6).exterior.coords)[:-1]
            if len(v) < 3 or len(v) > 250: 
                if len(v) < 3: continue
                v = np.array(shapely.Polygon(s.exterior).simplify(1.5).exterior.coords)[:-1][:250]
            if shapely.Polygon(v).exterior.is_ccw is False: v = v[::-1]
            sm = cls in SMALL or cls == 'roof'
            items.append((v, h - rh, rh, mn, t, ang, fc, rc, (1 if sm else 0) | (2 if cls in ('industrial', 'warehouse', 'parking', 'greenhouse') else 0) | (4 if cls in ('office', 'commercial', 'retail') or h > 35 else 0) | (8 if cls in ('church', 'castle') else 0), a * h))
lx = np.array(LM, float)
for i, (o, g) in enumerate(zip(B, bg)):
    if o['is_underground'] or not (abs(cen[i, 0]) < H - 20 and abs(cen[i, 1]) < H - 20) or area[i] < 12: continue
    nm = (o['names'] or {}).get('primary') or ''; cls = o['class']
    if (np.hypot(*(lx[:, :2] - cen[i]).T) < lx[:, 2]).any() and not KEEP.search(nm): continue
    if cls == 'roof' and area[i] > 8000 and math.hypot(cen[i, 0] + 520, cen[i, 1] - 1670) < 90: continue     # Dach Tiefbahnhof: eigenes Modell
    ps = [(p, q_) for p, q_ in parts.get(o['id'], []) if (p['height'] or p['num_floors']) and not p['is_underground']]
    h = hs[i] or (guess[i] if not small[i] else 3.0)
    if not hs[i] and cls in FL: h = h if .5 < h / (FL[cls] * 3.1 + 1) < 2.2 else FL[cls] * 3.1 + 2
    if 'Schloss' in nm or 'Residenz' in nm: cls = 'castle'
    if cls == 'greenhouse': h = min(h, 5)
    if cls == 'roof': h = min(h, 7) if not hs[i] else h
    for p, q_ in ps:
        ph = p['height'] or p['num_floors'] * 3.3 + (p['roof_height'] or 0)
        add(q_, {**p, 'facade_color': p['facade_color'] or o['facade_color'], 'roof_color': p['roof_color'] or o['roof_color']}, max(ph, 2), p['min_height'] or 0, p['roof_shape'] or 'flat', p['roof_height'], cls, q_.area, i)
    if ps:
        rest = g.difference(shapely.unary_union([q_.buffer(.3) for _, q_ in ps]).buffer(0)) if sum(q_.area for _, q_ in ps) < area[i] * .9 else None
        if rest is None or rest.is_empty: continue
        for q_ in polys(rest):
            if q_.area > 20: add(q_, o, h, 0, o['roof_shape'] or 'flat', None, cls, q_.area, i)
        continue
    add(g, o, h, h - 1 if cls in ('roof', 'carport') else (o['min_height'] or 0), o['roof_shape'], None, cls, area[i], i)
print('Gebaeudeteile', len(items))
C = 16; cs = 2 * H / C; ch = defaultdict(list)
for it in items:
    c = it[0].mean(0); ch[(int((H - c[1]) // cs), int((c[0] + H) // cs))].append(it)
idx = []; buf = bytearray()
for r in range(C):
    for c in range(C):
        L = sorted(ch.get((r, c), []), key=lambda i: -i[-1]); idx.append([len(buf), len(L)])
        ox, oy = -H + (c + .5) * cs, H - (r + .5) * cs
        for v, ev, rh, mn, t, ang, fc, rc, fl, _ in L:
            buf += struct.pack('<BBBBHHH', len(v), t, fl, int(ang / math.pi * 255), int(ev * 10), int(rh * 10), max(0, int(mn * 10))) + bytes(int(x) for x in fc) + bytes(int(x) for x in rc)
            buf += np.round((v - [ox, oy]) * [10, -10]).clip(-32000, 32000).astype('<i2').tobytes()
gz('buildings.txt', buf)

# --- Baeume ausserhalb des Waldes: kartierte Einzelbaeume + Gartenbaeume nach NDVI ---
nir, red = np.load('d/nir.npy')[0].astype(float), np.load('d/red.npy')[0].astype(float)
ndvi = (nir - red) / (nir + red + 1); np.save('d/ndvi.npy', ndvi)
pts = [shapely.get_coordinates(g)[0] for o, g in zip(land, lg) if o['class'] == 'tree' and g.geom_type == 'Point']
for o, g in zip(land, lg):
    if o['class'] == 'tree_row' and g.geom_type == 'LineString': pts += [np.array(g.interpolate(s).coords[0]) for s in np.arange(4, g.length, 9)]
lu, lug = load('land_use', ['class', 'subtype'])
M4 = 4 * N; bfine = mask(bg, M4)
road_fine = lines([(g, 8 if o['class'] in ('residential', 'service', 'living_street', 'unclassified') else 14 if o['subtype'] == 'rail' or o['class'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') else 2.5) for o, g in zip(seg, sg) if g.geom_type == 'LineString'], M4)
nope = mask([g for o, g in zip(lu, lug) if o['class'] in ('farmland', 'meadow', 'pitch', 'vineyard', 'railway', 'track', 'industrial', 'construction', 'plaza', 'parking', 'fairway')], M4)
block = np.maximum.reduce([bfine, road_fine, nope, mask([g for g in wg if g.geom_type.endswith('Polygon')], M4)]) > 0
block |= nd.zoom(forest, 4, order=0) > 0
orch = mask([g for o, g in zip(lu, lug) if o['class'] in ('orchard', 'allotments', 'park', 'garden', 'cemetery')], M4) > 0
cand = rng.uniform(-H, H, (2600000, 2)); I = ((H - cand[:, 1]) / 2.5).astype(int).clip(0, M4 - 1); J = ((cand[:, 0] + H) / 2.5).astype(int).clip(0, M4 - 1)
nv = ndvi[(I // 4), (J // 4)]; urban = nd.uniform_filter((mask(bg) > 0).astype(np.float32), 15)[I // 4, J // 4]
pr = np.clip((nv - .32) * 2.2, 0, 1) * np.where(orch[I, J], .75, np.clip(urban * 5, 0, 1) * .62)
keep = cand[(~block[I, J]) & (rng.random(len(cand)) < pr)]
print('kartiert', len(pts), 'ergaenzt', len(keep))
allp = np.vstack([np.array(pts), keep]); allp = allp[(np.abs(allp) < H - 5).all(1)]; size = np.clip(rng.normal(1, .25, len(allp)), .5, 1.7)
cid = ((H - allp[:, 1]) // cs).astype(int) * C + ((allp[:, 0] + H) // cs).astype(int); o_ = np.argsort(cid, kind='stable')
cnt = np.bincount(cid, minlength=C * C).tolist()
u = np.round((allp[o_] + H) / (2 * H) * 65535).astype('<u2')
gz('trees.txt', u[:, 0].tobytes() + u[:, 1].tobytes() + (size[o_] * 100).astype('u1').tobytes())

# --- Bruecken ---
WID = {'motorway': 15, 'trunk': 13, 'primary': 12, 'secondary': 10, 'tertiary': 9, 'residential': 7, 'unclassified': 7, 'living_street': 6, 'service': 5, 'standard_gauge': 9, 'light_rail': 7, 'tram': 7}
from shapely.ops import substring
br = []
for o, g in zip(seg, sg):
    if g.geom_type != 'LineString': continue
    w_ = WID.get(o['class'], 3.2)
    for a, b in flag_ranges(o['road_flags'], 'is_bridge') + flag_ranges(o['rail_flags'], 'is_bridge'):
        s = substring(g, a, b, normalized=True)
        if s.geom_type != 'LineString' or s.length < 14: continue
        c = np.array(s.simplify(.5).coords)
        if np.abs(c).max() > H - 30: continue
        # Enden 12 m verlaengert: Auflagerhoehe vom Hang, nicht aus dem Einschnitt
        e = lambda p, q_: p + (p - q_) / max(np.hypot(*(p - q_)), .1) * 12
        z0, z1 = ground(*[[p] for p in e(c[0], c[1])])[0], ground(*[[p] for p in e(c[-1], c[-2])])[0]
        br.append([round(w_, 1), 1 if o['subtype'] == 'rail' else 0, round(float(z0), 1), round(float(z1), 1)] + [round(float(x), 1) for x in c.ravel()])
print('Bruecken', len(br))

# --- Laternen, Masten, Ortsnamen, Index ---
inf, ig = load('infrastructure', ['class', 'subtype', 'height', 'names'])
py = [[round(g.x), round(g.y)] for o, g in zip(inf, ig) if o['class'] == 'power_tower' and g.geom_type == 'Point' and max(abs(g.x), abs(g.y)) < H]
div, dg = load('division', ['subtype', 'class', 'names'])
seen = set(); pl = []
for o, g in zip(div, dg):
    n = o['names']['primary']; k = {'locality': 0, 'macrohood': 1, 'neighborhood': 2}.get(o['subtype'])
    if k is None or n in seen or max(abs(g.x), abs(g.y)) > H: continue
    seen.add(n); pl.append([n, round(g.x), round(g.y), k])
json.dump(dict(H=H, chunks=C, buildings=idx, trees=cnt, bridges=br, pylons=py, places=pl), open(f'{OUT}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# --- Maske 4096: R = Wasser, G = Laternenschein, B = Baumkronen ---
wat = Image.fromarray((np.maximum(mask([g for o, g in zip(water, wg) if g.geom_type.endswith('Polygon') and o['class'] not in ('swimming_pool',)], 8192), 0) * 255).astype('u1')).resize((4096, 4096), Image.BOX)
glow = lines([(g, 9) for o, g in zip(seg, sg) if g.geom_type == 'LineString' and o['class'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'pedestrian', 'unclassified') and not flag_ranges(o['road_flags'], 'is_tunnel')], 4096)
urb = nd.zoom(np.clip(nd.gaussian_filter((mask(bg) > 0).astype(np.float32), 5) * 6, 0, 1), 2, order=1)
main = lines([(g, 13) for o, g in zip(seg, sg) if g.geom_type == 'LineString' and o['class'] in ('motorway', 'trunk', 'primary', 'secondary') and not flag_ranges(o['road_flags'], 'is_tunnel')], 4096)
gl = nd.gaussian_filter(np.maximum(glow * .55, main) * np.maximum(urb, main * .5), 1.1)
can = np.asarray(Image.fromarray((canopy * 255).astype('u1')).resize((4096, 4096), Image.BILINEAR))
Image.fromarray(np.dstack([np.asarray(wat), (np.clip(gl, 0, 1) * 255).astype('u1'), can])).save(f'{OUT}/mask.png', optimize=True)
np.save('d/dtm.npy', dtm)
