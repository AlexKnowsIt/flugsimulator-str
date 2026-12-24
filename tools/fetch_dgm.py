"""Laedt das Gelaendemodell DGM1 (1 m, Laserscan) des LGL Baden-Wuerttemberg und mittelt es auf 5 m -> d/dgm5.npy. Rund 2,1 GB Download."""
import os, zipfile, urllib.request
import numpy as np, pyarrow.csv as pc
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
CX, CY, H, HN = 513960, 5401910, 10240, 17920       # wie common.py
M, R = 2 * H // 5, (H + HN) // 5       # Spalten und Zeilen (5 m)
X0, Y1 = CX - H, CY + HN
TILES = [(e, n) for e in range(503, 525, 2) for n in range(5390, 5420, 2)]
name = lambda e, n: f'd/dgm/dgm1_32_{e}_{n}_2_bw.zip'
def get(t):
    p = name(*t)
    if not os.path.exists(p): urllib.request.urlretrieve('https://opengeodata.lgl-bw.de/data/dgm/' + os.path.basename(p), p + '.teil'); os.rename(p + '.teil', p)
def read(t):
    s, c = np.zeros((R, M), np.float32), np.zeros((R, M), np.uint8); z = zipfile.ZipFile(name(*t))
    for f in z.namelist():
        if not f.endswith('.xyz'): continue
        x, y, h = (a.to_numpy() for a in pc.read_csv(z.open(f), pc.ReadOptions(column_names=['x', 'y', 'h']), pc.ParseOptions(delimiter=' ')).columns)
        i, j = np.floor((Y1 - y) / 5).astype(int), np.floor((x - X0) / 5).astype(int)
        k = (i >= 0) & (i < R) & (j >= 0) & (j < M) & (h > 50) & (h < 1500); q = i[k] * M + j[k]
        if len(q): s += np.bincount(q, h[k], R * M).reshape(R, M).astype(np.float32); c += np.bincount(q, minlength=R * M).reshape(R, M).astype(np.uint8)
    i, j = np.nonzero(c); 
    if not len(i): return None
    w = np.s_[i.min():i.max() + 1, j.min():j.max() + 1]; return w, s[w], c[w]
if __name__ == '__main__':
    os.makedirs('d/dgm', exist_ok=True)
    with ThreadPoolExecutor(6) as ex: list(ex.map(get, TILES))
    s, c = np.zeros((R, M)), np.zeros((R, M), int)
    with ProcessPoolExecutor() as ex:
        for r in ex.map(read, TILES):
            if r: s[r[0]] += r[1]; c[r[0]] += r[2]
    print('Zellen ohne Messwert:', (c == 0).sum(), 'Punkte je Zelle:', c.min(), c.max())
    assert (c > 0).all(), 'Luecken im Gelaende'
    np.save('d/dgm5.npy', (s / c).astype(np.float32)); print('Hoehe', (s / c).min(), (s / c).max())
