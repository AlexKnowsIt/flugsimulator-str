"""Gemeinsames: lokales Koordinatensystem (Meter, UTM32, Ursprung Kartenmitte, y = Nord)."""
import numpy as np, pyarrow.parquet as pq, shapely
from pyproj import Transformer
T = Transformer.from_crs(4326, 32632, always_xy=True)
CX, CY, H, HN = 513960, 5401910, 10240, 17920     # Ursprung; Detailregion reicht H nach Westen, Osten und Sueden, HN nach Norden (bis Ludwigsburg)

def load(t, cols):
    tb = pq.read_table(f'd/{t}.parquet', columns=cols + ['geometry'])
    g = shapely.from_wkb(tb['geometry'].to_numpy(zero_copy_only=False))
    g = shapely.transform(g, lambda a: np.c_[np.array(T.transform(a[:, 0], a[:, 1])).T - [CX, CY]])
    return tb.drop(['geometry']).to_pylist(), g

def flag_ranges(rules, name):
    """Abschnitte (von, bis) einer Overture-Regel, die `name` setzen."""
    return [tuple(r['between'] or (0, 1)) for r in rules or [] if name in (r['values'] or [])]

def polys(g):
    if g.geom_type == 'Polygon': return [g] if not g.is_empty else []
    return [q for p in getattr(g, 'geoms', []) for q in polys(p)]
