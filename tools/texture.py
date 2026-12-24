"""Bodentexturen: Satellitenbild + scharf gezeichnete Karte, 8x11 Kacheln je 2048 px (1,25 m/px). Aufruf aus dem Datenordner."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import skia
from PIL import Image
from scipy import ndimage as nd
from multiprocessing import Pool
OUT = sys.argv[1]; ONLY = [tuple(map(int, a.split(','))) for a in sys.argv[2:]]
K, KR, PX, SZ = 8, 11, 2048, 2 * H / 8
ROAD = {'motorway': (12.5, (112, 112, 114)), 'trunk': (11, (112, 112, 114)), 'primary': (11, (118, 118, 119)), 'secondary': (9.5, (122, 121, 121)), 'tertiary': (8, (126, 125, 124)),
        'residential': (6, (134, 132, 130)), 'unclassified': (5.5, (134, 132, 130)), 'living_street': (5.5, (150, 142, 134)), 'service': (4, (142, 140, 136)), 'unknown': (4, (142, 140, 136)),
        'pedestrian': (6, (182, 172, 158)), 'cycleway': (2.4, (150, 142, 134)), 'footway': (1.8, (172, 162, 146)), 'path': (1.6, (150, 134, 108)), 'track': (3, (160, 145, 116)), 'steps': (2, (170, 162, 150)), 'bridleway': (2, (150, 134, 108))}
ORDER = ['path', 'bridleway', 'steps', 'footway', 'cycleway', 'track', 'service', 'unknown', 'pedestrian', 'living_street', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway']
AREA = {'grass': ((104, 124, 62), .55), 'meadow': ((122, 134, 74), .35), 'park': ((92, 116, 58), .45), 'garden': ((100, 122, 62), .5), 'village_green': ((104, 126, 64), .5), 'recreation_ground': ((106, 126, 66), .45),
        'cemetery': ((88, 106, 62), .5), 'allotments': ((92, 108, 62), .4), 'orchard': ((104, 122, 64), .4), 'fairway': ((108, 140, 70), .6), 'green': ((110, 150, 76), .7), 'residential': None,
        'pedestrian': ((186, 177, 164), .85), 'plaza': ((190, 181, 168), .85), 'railway': ((132, 120, 108), .65), 'construction': ((168, 146, 118), .45), 'playground': ((176, 156, 118), .6), 'flowerbed': ((150, 110, 90), .6), 'stadium': ((160, 158, 152), .5), 'school': ((150, 146, 136), .3), 'industrial': ((150, 147, 142), .3)}
def paint(c, a=1., w=0):
    p = skia.Paint(AntiAlias=True, Color=skia.Color(*[int(x) for x in c], int(a * 255)))
    if w: p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w); p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
    return p
def init():
    global D, base, ndvi, dtm, dens
    D = {k: load(k, c) for k, c in dict(land_use=['class', 'subtype'], land=['class'], water=['class', 'subtype'], segment=['subtype', 'class', 'road_flags', 'rail_flags'], infrastructure=['class', 'subtype'], building=['class']).items()}
    for k in D: D[k] = (*D[k], shapely.STRtree(D[k][1]))
    base = np.load('d/rgb.npy').astype(np.float32); ndvi = np.load('d/ndvi.npy').astype(np.float32); dtm = np.load('d/dtm.npy')
    c = shapely.get_coordinates(shapely.centroid(D['building'][1])); dens, _, _ = np.histogram2d(HN - c[:, 1], c[:, 0] + H, (2816, 2048), [[0, H + HN], [0, 2 * H]], weights=np.minimum(shapely.area(D['building'][1]), 2500))
    dens = np.clip(nd.gaussian_filter(dens, 4) / 100 * 7 - .25, 0, 1).astype(np.float32)
def tile(rc):
    r, c = rc; x0, y1 = -H + c * SZ, HN - r * SZ; k = PX / SZ; box = shapely.box(x0 - 30, y1 - SZ - 30, x0 + SZ + 30, y1 + 30)
    get = lambda n: [(D[n][0][i], D[n][1][i]) for i in sorted(D[n][2].query(box, 'intersects'))]
    yy = (np.arange(PX) + .5) / k / 10 + r * SZ / 10 - .5; xx = (np.arange(PX) + .5) / k / 10 + c * SZ / 10 - .5; co = np.meshgrid(yy, xx, indexing='ij')
    up = lambda a, o=1: nd.map_coordinates(a, co, order=o, mode='nearest')
    s = np.dstack([up(b, 3) for b in base]).clip(0, 255); s = (s / 255) ** .72 * 255 * 1.08
    s = s * np.array([.93, 1.0, .95])                       # Augusttrockenheit leicht abmildern
    v = np.clip((up(ndvi) - .15) / .5, 0, 1)[..., None]; town = np.array([158, 152, 142]) * (1 - v) + np.array([88, 106, 56]) * v
    d = up(dens)[..., None] * .8; img = s * (1 - d) + town * d
    a = np.dstack([img.clip(0, 255), np.full((PX, PX), 255)]).astype(np.uint8).copy()
    sf = skia.Surface(a, colorType=skia.kRGBA_8888_ColorType); cv = sf.getCanvas()
    def path(g):
        p = skia.Path(); p.setFillType(skia.PathFillType.kEvenOdd)
        def ring(q, close):
            q = (np.asarray(q.coords)[:, :2] - [x0, y1]) * [k, -k]; p.addPoly([skia.Point(*map(float, t)) for t in q], close)
        for q in polys(g): ring(q.exterior, True); [ring(i, True) for i in q.interiors]
        for q in ([g] if g.geom_type == 'LineString' else [t for t in getattr(g, 'geoms', []) if t.geom_type == 'LineString']): ring(q, False)
        return p
    lu = sorted(((o, g) for o, g in get('land_use') if 'olygon' in g.geom_type), key=lambda t: -t[1].area)
    for o, g in lu:
        cl = o['class']; st = AREA.get(cl)
        if st: cv.drawPath(path(g), paint(*st))
        elif cl == 'vineyard':
            p = path(g); cv.drawPath(p, paint((132, 128, 78), .6)); q = g.representative_point(); i, j = np.clip([(HN - q.y) / 10, (q.x + H) / 10], 6, (2809, 2041)).astype(int)
            w = dtm[max(i - 6, 0):i + 7, max(j - 6, 0):j + 7]; gy, gx = np.gradient(w); ang = math.atan2(gy.mean(), gx.mean())      # Zeilen in Falllinie
            cv.save(); cv.clipPath(p, True); b = g.bounds; R = math.hypot(b[2] - b[0], b[3] - b[1]) / 2 * k + 4; mx, my = ((b[0] + b[2]) / 2 - x0) * k, (y1 - (b[1] + b[3]) / 2) * k
            cv.translate(mx, my); cv.rotate(math.degrees(ang)); pt = paint((62, 88, 36), .85, 1.7)
            for t in np.arange(-R, R, 3.4): cv.drawLine(-R, float(t), R, float(t), pt)
            cv.restore()
        elif cl == 'pitch':
            rr = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords); e = np.sort([np.hypot(*(rr[1] - rr[0])), np.hypot(*(rr[2] - rr[1]))]); big = e[1] > 60
            cv.drawPath(path(g), paint((92, 142, 62) if big else [(176, 98, 66), (96, 138, 70), (84, 120, 128)][int(abs(rr[0, 0])) % 3], .85))
            if big and g.area > .85 * e[0] * e[1]:
                w = paint((240, 240, 235), .8, 1.1); cv.drawPath(path(g.buffer(-3)), w); m = [(rr[a_] + rr[a_ + 1]) / 2 for a_ in range(4)]
                m = (m[0], m[2]) if np.hypot(*(m[0] - m[2])) < np.hypot(*(m[1] - m[3])) else (m[1], m[3]); cv.drawPath(path(shapely.LineString(m)), w); cv.drawPath(path(g.centroid.buffer(9.15).exterior), w)
        elif cl == 'track': cv.drawPath(path(g), paint((172, 88, 64), .8))
    if HOF.intersects(box): cv.drawPath(path(HOF), paint(*AREA['plaza']))
    for o, g in get('land'):
        if o['class'] in ('forest', 'wood') and 'olygon' in g.geom_type: cv.drawPath(path(g), paint((40, 60, 28), .45))
        elif o['class'] in ('scrub', 'shrubbery') and 'olygon' in g.geom_type: cv.drawPath(path(g), paint((74, 92, 44), .5))
        elif o['class'] == 'sand' and 'olygon' in g.geom_type: cv.drawPath(path(g), paint((212, 192, 150), .7))
    inf = get('infrastructure')
    for o, g in inf:
        if o['class'] in ('parking', 'apron') and 'olygon' in g.geom_type: cv.drawPath(path(g), paint((150, 148, 144) if o['class'] == 'parking' else (178, 175, 168), .85))
    for o, g in inf:
        if o['class'] in ('taxiway', 'taxilane', 'runway', 'stopway'):
            rw = o['class'] == 'runway'; p = path(g)
            if 'olygon' in g.geom_type: cv.drawPath(p, paint((140, 140, 138) if rw else (160, 158, 152)))
            else:
                cv.drawPath(p, paint((140, 140, 138) if rw else (160, 158, 152), 1, (45 if rw else 20) * k)); w = paint((245, 245, 245) if rw else (220, 180, 60), .9, 1.2 if rw else .8)
                if rw: w.setPathEffect(skia.DashPathEffect.Make([30 * k, 20 * k], 0))
                cv.drawPath(p, w)
    for o, g in get('water'):
        p = path(g)
        if 'olygon' in g.geom_type:
            if o['class'] == 'swimming_pool': cv.drawPath(p, paint((90, 190, 214)))
            else: cv.drawPath(p, paint((120, 116, 92), .7, 3)); cv.drawPath(p, paint((52, 72, 62)))
        elif o['class'] in ('stream', 'river'): cv.drawPath(p, paint((58, 78, 48), .8, 2))
    bp = [(path(g), g) for o, g in get('building') if o['class'] != 'roof']
    halo = paint((38, 38, 34), .5, 5); halo.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 2.2))
    for p, _ in bp: cv.drawPath(p, halo)
    rail, road = [], []
    for o, g in get('segment'):
        if g.geom_type != 'LineString' or o['subtype'] == 'water': continue
        cut = sorted(flag_ranges(o['road_flags'], 'is_tunnel') + flag_ranges(o['rail_flags'], 'is_tunnel') + flag_ranges(o['road_flags'], 'is_bridge') + flag_ranges(o['rail_flags'], 'is_bridge')); a_ = 0.; L = []
        for u, w in cut:
            if u > a_ + 1e-6: L.append((a_, u))
            a_ = max(a_, w)
        if a_ < 1 - 1e-6: L.append((a_, 1.))
        from shapely.ops import substring
        for u, w in L:
            t = g if (u, w) == (0., 1.) else substring(g, u, w, normalized=True)
            if t.geom_type == 'LineString': (rail if o['subtype'] == 'rail' else road).append((o['class'], path(t)))
    for cl, p in rail: cv.drawPath(p, paint((126, 114, 102), 1, 4.4 * k))
    for cl, p in rail: cv.drawPath(p, paint((88, 78, 70), .9, 2.2 * k))
    for cl, p in rail: cv.drawPath(p, paint((164, 154, 144), .8, .7))
    road.sort(key=lambda t: ORDER.index(t[0]) if t[0] in ORDER else 0)
    for cl, p in road:
        if cl in ('residential', 'tertiary', 'secondary', 'primary', 'living_street', 'unclassified'): cv.drawPath(p, paint((172, 166, 156), .7, (ROAD[cl][0] + 3.4) * k))
    for cl, p in road:
        w, col = ROAD.get(cl, (3, (150, 146, 140))); cv.drawPath(p, paint(col, .95 if w > 3 else .75, w * k))
    for cl, p in road:
        if cl in ('motorway', 'trunk', 'primary', 'secondary'):
            w = paint((232, 232, 226), .75, .75)
            w.setPathEffect(skia.DashPathEffect.Make([6 * k, 9 * k], 0)); cv.drawPath(p, w)
    for p, _ in bp: cv.drawPath(p, paint((112, 104, 96)))
    im = Image.fromarray(a[..., :3]); im.save(f'{OUT}/g{r}{c}.webp', quality=74, method=5)
    return rc, np.asarray(im.resize((512, 512), Image.BOX))
if __name__ == '__main__':
    init(); over = np.zeros((KR * 512, 4096, 3), np.uint8)
    with Pool(4) as p:
        for (r, c), t in p.imap_unordered(tile, ONLY or [(r, c) for r in range(KR) for c in range(K)]): over[r * 512:r * 512 + 512, c * 512:c * 512 + 512] = t
    if not ONLY:
        Image.fromarray(over).save(f'{OUT}/ground.webp', quality=80, method=5); Image.fromarray(over).resize((768, 1056), Image.BOX).save(f'{OUT}/map.jpg', quality=82)
        f = np.moveaxis(np.load('d/rgbfar.npy'), 0, -1).astype(np.float32); f = ((f / 255) ** .72 * 255 * 1.08 * [.93, 1, .95]).clip(0, 255).astype('u1'); Image.fromarray(f).save(f'{OUT}/far.webp', quality=78, method=5)
