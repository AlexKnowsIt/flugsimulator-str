"""Musik, Geraeusche und Stimme zum Film -> <out>/mix.wav und <out>/effekte.wav. Aufruf: python film/ton.py <out>
"Jingle Bells" (J. L. Pierpont, 1857) ist gemeinfrei; Klaenge: FluidR3 GM (MIT); Stimme: film/stimme.wav, erzeugt mit Piper und Thorsten-Voice (CC0)."""
import sys, subprocess, numpy as np, mido, scipy.signal as sg, soundfile as sf
out = sys.argv[1]; SR = 48000; BAR = 1.2; Q = BAR / 4; LEN = 28.8; rng = np.random.default_rng(3)
ev = []                                                             # (s, Kanal, Ton, Staerke, Dauer s)
def n(ch, bar, beat, dur, notes, vel, spread=0):
    for i, k in enumerate(np.atleast_1d(notes)): ev.append((max(0, bar * BAR + beat * Q + i * spread + rng.normal(0, .004)), ch, int(k), int(np.clip(vel + rng.normal(0, 3), 1, 127)), dur * Q))
PROG = dict(strings=48, pizz=45, celesta=8, glock=9, flute=73, horn=60, brass=61, choir=52, harp=46, tuba=58, bells=14, tremolo=44, clar=71, timp=47)
CH = {k: i + (i >= 9) for i, k in enumerate(PROG)}
VOL = dict(strings=88, pizz=100, celesta=112, glock=78, flute=92, horn=84, brass=74, choir=84, harp=96, tuba=80, bells=84, tremolo=78, clar=84, timp=96)
PAN = dict(strings=52, pizz=78, celesta=44, glock=88, flute=58, horn=40, brass=80, choir=64, harp=30, tuba=70, bells=90, tremolo=60, clar=72, timp=66)
c = lambda k: CH[k]
B, C5, D5, A, G = 71, 72, 74, 69, 67
M1 = [[(0,1,B),(1,1,B),(2,2,B)], [(0,1,B),(1,1,B),(2,2,B)], [(0,1,B),(1,1,D5),(2,1.5,G),(3.5,.5,A)], [(0,4,B)],
      [(0,1,C5),(1,1,C5),(2,1.5,C5),(3.5,.5,C5)], [(0,1,C5),(1,1,B),(2,1,B),(3,.5,B),(3.5,.5,B)], [(0,1,B),(1,1,A),(2,1,A),(3,1,B)], [(0,2,A),(2,2,D5)]]
M2 = M1[:5] + [[(0,1,C5),(1,1,B),(2,1,B),(3,.5,B),(3.5,.5,B)], [(0,1,D5),(1,1,D5),(2,1,C5),(3,1,A)], [(0,4,G)]]
H1 = 'G G G G7 C G A7 D7'.split(); H2 = 'G G G G7 C G D7 G'.split()
CHD = {'G': (43, [55, 59, 62]), 'G7': (43, [55, 59, 65]), 'C': (48, [55, 60, 64]), 'A7': (45, [55, 61, 64]), 'D7': (38, [54, 60, 62]), 'Em': (40, [55, 59, 64]), 'Am7': (45, [55, 60, 64])}
# Auftakt: Streicherflaeche, Harfe, Celesta deutet das Motiv an
for b, h in enumerate(['G', 'Em', 'Am7', 'D7']):
    r, t = CHD[h]; n(c('tremolo'), b, 0, 4.1, [r + 12] + [x + 12 for x in t], 44 + b * 13); n(c('strings'), b, 0, 4.1, [r] + t, 40 + b * 12)
    for i in range(8): n(c('harp'), b, i * .5, 1.5, (t + [t[0] + 12, t[1] + 12, t[2] + 12, t[0] + 24, t[1] + 24])[i], 58 + b * 7)
for b in (0, 1): [n(c('celesta'), b, x, d, k + 12, 76) for x, d, k in M1[b]]
n(c('celesta'), 2, 0, 1, [81, 84], 74); n(c('celesta'), 2, 1, 1, [83, 86], 76); n(c('celesta'), 2, 2, 2, [84, 88], 80); n(c('flute'), 3, 0, 3, 81, 74); n(c('horn'), 2, 0, 8, [50, 57], 62)
for i in range(12): n(c('harp'), 3, 2 + i / 6, 1, 62 + [0,2,4,5,7,9,12,14,16,17,19,21][i], 66 + i * 3)
for i in range(16): n(c('timp'), 3, 2 + i / 8, .15, 38, 30 + i * 5)
# Erster Durchgang leicht, zweiter mit vollem Orchester
for k, (M, H) in enumerate(((M1, H1), (M2, H2))):
    for i in range(8):
        b = 4 + k * 8 + i; r, t = CHD[H[i]]
        for x, d, p in M[i]:
            n(c('celesta'), b, x, d, p + 12, 92); n(c('glock'), b, x, d, p + 12, 60 + 14 * k)
            if k: n(c('strings'), b, x, d * .95, [p, p + 12], 96); n(c('brass'), b, x, d * .85, p, 80); n(c('horn'), b, x, d * .9, p - 12, 78)
            else: n(c('flute'), b, x, d * .92, p + 12, 82); n(c('clar'), b, x, d * .9, p, 66)
        for x in (0, 2): n(c('pizz'), b, x, .8, [r if x == 0 else r + 7, r + 12], 92); n(c('tuba'), b, x, .8, (r if x == 0 else r - 5) if r > 40 else r, 56 + 22 * k)
        for x in (1, 3): n(c('pizz'), b, x, .5, [q + 12 for q in t], 76)
        if k:
            n(c('choir'), b, 0, 3.9, [q + 12 for q in t], 74); n(c('strings'), b, 0, 3.9, [r + 12] + t, 58); n(c('timp'), b, 0, .8, r if r < 50 else r - 12, 92)
            for q in range(8): n(c('harp'), b, q * .5, .6, (t + [t[0] + 12, t[1] + 12, t[2] + 12, t[1] + 12, t[0] + 12])[q] + 12, 62)
        elif i % 2: n(c('harp'), b, 2, 2, [q + 12 for q in t] + [t[0] + 24], 72, .035)
        if k == 0 and i > 3: n(c('strings'), b, 0, 3.9, [q + 12 for q in t], 46 + 5 * i)
for i in range(16): n(c('timp'), 11, 2 + i / 8, .15, 38, 40 + i * 4)
# Schluss: Akkord auf dem fertigen Schriftzug, dann Ausklang unter der Stimme
n(c('strings'), 20, 0, 13, [43, 55, 62, 67, 71, 79], 82); n(c('choir'), 20, 0, 13, [55, 62, 67, 71], 76); n(c('horn'), 20, 0, 9, [55, 62], 66); n(c('timp'), 20, 0, 3, 43, 104)
for x in (0, 4, 8): n(c('bells'), 20, x, 8, [67, 74][x == 4], 88 - x * 3)
n(c('harp'), 20, 0, 6, [43, 50, 55, 59, 62, 67, 71, 74, 79, 83, 86, 91], 78, .05); [n(c('celesta'), 22, x * .5, 4, k, 66 - x * 3) for x, k in enumerate([79, 83, 86, 91])]
mid = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mid.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); L = []
for k, i in CH.items(): L += [(0, 0, mido.Message('program_change', channel=i, program=PROG[k])), (0, 0, mido.Message('control_change', channel=i, control=7, value=VOL[k])), (0, 0, mido.Message('control_change', channel=i, control=10, value=PAN[k])), (0, 0, mido.Message('control_change', channel=i, control=91, value=58))]
for t, ch, k, v, d in ev: L += [(t, 2, mido.Message('note_on', channel=ch, note=k, velocity=v)), (t + d, 1, mido.Message('note_off', channel=ch, note=k))]
last = 0
for t, _, m in sorted(L, key=lambda q: q[:2]): tk = round(t * 960); m.time = tk - last; last = tk; tr.append(m)
mid.save(out + '/m.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '.5', '-r', str(SR), '-o', 'synth.reverb.room-size=.7', '-o', 'synth.reverb.level=.5', '-o', 'synth.reverb.width=60', '-F', out + '/musik.wav', '/usr/share/sounds/sf2/FluidR3_GM.sf2', out + '/m.mid'], check=True, stdout=subprocess.DEVNULL)
NS = int(LEN * SR); fit = lambda x: np.pad(x[:NS], ((0, max(0, NS - len(x))), (0, 0))); mus = fit(sf.read(out + '/musik.wav')[0])
# Geraeusche
fx = np.zeros((NS, 2))
def put(t, x, g, pan=0.):
    i = int(t * SR); x = x[:max(0, NS - i)]; p = np.linspace(*pan, len(x)) if np.ndim(pan) else pan; fx[i:i + len(x)] += np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)], 1) * g
def jingle(dur=.32):                                               # Schellenkranz: viele kleine, unharmonische Gloeckchen
    t = np.arange(int(dur * SR)) / SR; x = np.zeros_like(t)
    for _ in range(26): f, d = rng.uniform(3800, 11500), rng.uniform(0, .035); u = np.clip(t - d, 0, None); x += np.sin(2 * np.pi * f * u) * np.exp(-u * rng.uniform(16, 42)) * (t > d) * rng.uniform(.3, 1)
    return x / 9
for i in range(int(24 / Q / 2) * 2):                               # auf jedem Schlag, Betonung auf 1 und 3
    t = i * Q; g = 4 * (.05 + .05 * min(1, t / 4.8)) * (1.0 if i % 2 == 0 else .55) * (1.25 if t >= 14.4 else 1); put(t, jingle(), g, .15 * (-1) ** i)
    if i % 4 == 3: put(t + Q / 2, jingle(.2), g * .5)
def whoosh(dur, lo, hi, peak=.5):
    t = np.arange(int(dur * SR)) / SR / dur; w = rng.normal(size=len(t)); o = np.zeros_like(t); z = [np.zeros((1, 2))] * 1; e = np.where(t < peak, (t / peak) ** 2.2, np.clip((1 - t) / (1 - peak), 0, 1) ** 1.8); m = np.exp(-((t - peak) / .28) ** 2)
    bands = [sg.sosfilt(sg.butter(2, [f, f * 1.7], 'band', fs=SR, output='sos'), w) for f in np.geomspace(lo, hi, 5)]
    for i, b in enumerate(bands): o += b * np.exp(-((m * 4 - i) / 1.1) ** 2)
    return o * e
for t, d, lo, hi, pk, g, p in [(0, 1.3, 250, 2600, .16, .55, (.1, .3)), (2.3, 1.2, 300, 1800, .3, .22, (.5, -.4)), (6.9, 2.4, 220, 1900, .52, .36, (.7, -.7)), (9.3, 2.6, 160, 2400, .3, .5, (0, 0)), (14.9, 2.2, 250, 3000, .72, .55, (-.1, .4)), (18.9, 1.6, 220, 2600, .3, .5, (0, .1)), (21.5, 2.6, 300, 3200, .45, .42, (-.9, .9))]: put(t, whoosh(d, lo, hi, pk), g * .42, p)
for i in range(70):                                                # Funken fallen in die Buchstaben
    t = np.arange(int(.9 * SR)) / SR; f = 440 * 2 ** ((rng.choice([79, 81, 83, 86, 88, 91, 93, 95]) + 12 - 69) / 12); w = 21.9 + 2.0 * i / 70 + rng.uniform(0, .1); put(w, np.sin(2 * np.pi * f * t) * np.exp(-t * 9) + .3 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 20), .022, -.8 + 1.6 * i / 70)
for t, g in ((4.8, .5), (14.4, .5), (24.0, .55)): u = np.arange(int(1.6 * SR)) / SR; put(t, np.sin(2 * np.pi * (46 * u + 14 * (1 - np.exp(-u * 18)) / 18)) * np.exp(-u * 3.6), g * .5)
# Stimme
x, r = sf.read(__file__.replace('ton.py', 'stimme.wav')); x = sg.resample_poly(x, SR, r); x = np.pad(sg.sosfilt(sg.butter(2, 70, 'high', fs=SR, output='sos'), x), (0, 4000)); x /= abs(x).max()
VT = 24.9; vo = np.zeros((NS, 2)); i = int(VT * SR); vo[i:i + len(x)] = x[:, None]; print('Stimme', VT, 'bis', round(VT + len(x) / SR, 2))
ir = rng.normal(size=(int(1.5 * SR), 2)) * np.exp(-np.arange(int(1.5 * SR)) / SR * 5)[:, None]; ir = sg.sosfilt(sg.butter(2, [250, 5500], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); wet = lambda y: fit(sg.fftconvolve(y, ir, axes=0))
t = np.arange(NS) / SR; duck = 1 - .82 * np.interp(t, [VT - .45, VT - .1, VT + len(x) / SR, VT + len(x) / SR + .5], [0, 1, 1, 0]); fade = np.interp(t, [0, .03, LEN - 1.6, LEN - .05], [0, 1, 1, 0])[:, None]
rms = np.sqrt((mus[int(5 * SR):int(24 * SR)] ** 2).mean()); mus *= .12 / rms; fx = fx * .8 + wet(fx) * .22
mix = (mus * duck[:, None] + fx + (vo * .8 + wet(vo) * .06)) * fade; k = .5; mix = np.where(abs(mix) > k, np.sign(mix) * (k + (1 - k) * np.tanh((abs(mix) - k) / (1 - k))), mix)
sf.write(out + '/mix.wav', mix, SR, subtype='PCM_24'); sf.write(out + '/effekte.wav', fx * fade, SR, subtype='PCM_24'); print('Spitze', abs(mix).max(), 'Musik-RMS je 2,4 s', [round(20 * np.log10(np.sqrt((mix[int(a * SR):int((a + 2.4) * SR)] ** 2).mean())), 1) for a in np.arange(0, 28.8, 2.4)])
