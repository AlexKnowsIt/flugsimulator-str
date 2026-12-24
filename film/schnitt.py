"""Bilder + Ton -> MP4. python film/schnitt.py <Bilder> <Ton-Ordner> <fps> <ziel.mp4> [--bild N ziel.png]"""
import sys, glob, subprocess, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
src, ton, fps, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; files = sorted(glob.glob(src + '/*.png')); H, W = cv2.imread(files[0]).shape[:2]; u = min(W, H) / 1080
F = lambda s, w='Medium': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf', round(s * u))
def words(rows):                                                    # (Text, Groesse, y-Anteil) -> Deckung 0..1
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for s, z, y in rows: d.text((W / 2, y * H), s, 255, F(z, 'Medium' if z > 30 else 'Regular'), anchor='mm')
    return np.asarray(im, np.float32) / 255
TITLE = words([('Region Stuttgart, kurz vor Weihnachten', 54, .115)])
CRED = words([('Karte: © OpenStreetMap-Mitwirkende, Overture Maps Foundation', 23, .927), ('Gelände: Datenquelle LGL, www.lgl-bw.de, dl-de/by-2-0', 23, .947), ('Enthält veränderte Copernicus-Daten (Sentinel-2, DEM)', 23, .967)])
foot = np.clip((np.linspace(0, 1, H, dtype=np.float32) - .84) / .09, 0, 1)[:, None, None]
ramp = lambda t, a, b, c, d: float(np.interp(t, [a, b, c, d], [0, 1, 1, 0]))
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); vig = (1 - .22 * np.clip(((xx / W - .5) ** 2 + (yy / H - .5) ** 2) * 2 - .18, 0, 1))[..., None]; rng = np.random.default_rng(1); grain = rng.normal(0, .0065, (8, H, W, 1)).astype(np.float32)
def grade(f):
    t = f / fps; x = cv2.imread(f'{src}/{f:05d}.png').astype(np.float32) / 255
    lum = x.max(2, keepdims=True); hi = x * np.clip((lum - .60) / .35, 0, 1) * (.35 if t < 4.8 else 1); s = cv2.resize(hi, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    glow = sum(g * cv2.GaussianBlur(s, (0, 0), r * u / 4) for r, g in ((7, .42), (22, .34), (64, .30))); x = 1 - (1 - x) * (1 - np.clip(cv2.resize(glow, (W, H)), 0, 1) * np.array([.62, .82, 1.], np.float32))
    x = (x + (x - x ** 2) * (x - .42) * .55) * vig
    for m, o, sh in ((TITLE, ramp(t, .75, 1.15, 3.9, 4.25), .45), (CRED, ramp(t, 25.6, 26.2, 99, 100) * .85, .3)):
        if m is CRED: x = x * (1 - .72 * o * foot)
        if o > 0: b = cv2.GaussianBlur(m, (0, 0), 9 * u); x = x * (1 - np.clip(b * sh * o * 1.4, 0, 1))[..., None]; x = x + (1 - x) * (m * o)[..., None]
    return (np.clip(x + grain[f % 8], 0, 1) * 255 + .5).astype(np.uint8)
if '--bild' in sys.argv: i = sys.argv.index('--bild'); cv2.imwrite(sys.argv[i + 2], grade(int(sys.argv[i + 1]))); sys.exit()
from concurrent.futures import ThreadPoolExecutor
cv2.setNumThreads(1); n = len(files); p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-i', ton + '/mix.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1', '-af', 'volume=1.4dB,alimiter=limit=.82:level=false:attack=2:release=60', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-t', f'{n / fps}', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
with ThreadPoolExecutor(4) as ex:
    for i in range(0, n, 16):
        for fr in ex.map(grade, range(i, min(n, i + 16))): p.stdin.write(fr.tobytes())
p.stdin.close(); sys.exit(p.wait())
