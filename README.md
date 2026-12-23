# Rundflug Stuttgart

Flugsimulator im Browser: mit einem Propellerflugzeug über Stuttgart und die Region fliegen, am Tag, im Sonnenuntergang oder als Weihnachtsflug mit Rentierschlitten.

Das Detailgebiet umfasst 20 × 20 km: Kessel, Feuerbach, Zuffenhausen, Bad Cannstatt, Untertürkheim mit Grabkapelle, Fellbach, die Filder mit Flughafen und Schloss Solitude. Dahinter folgt gröberes Umland bis zur Schwäbischen Alb.

## Starten

Die Seite braucht einen Webserver (kein Doppelklick auf `index.html`), sonst nichts:

    python3 -m http.server 8000

Danach http://localhost:8000 in Chrome, Edge, Firefox oder Safari öffnen. Jeder statische Webspace, etwa GitHub Pages, funktioniert ebenso.

## Steuerung

| Taste | Wirkung |
| --- | --- |
| ↑ / ↓ | Nase senken / heben (umkehrbar im Menü) |
| ← / → | Kurve |
| W / S | Mehr / weniger Tempo |
| A / D | Seitenruder |
| Leertaste | Zeitraffer |
| Maus ziehen, Rad | Umsehen, Abstand |
| C, L, M | Ansicht, Beschriftung, Ton |
| T, Z, P | Tag/Abend, Ziele, Pause |
| X | Weihnachtsmodus |

Gamepad und Touch werden unterstützt. Einen Absturz gibt es nicht. Läuft es ruckelig, hilft „Grafik: Niedrig“ im Menü.

## Aufbau

- `js/world.js`: Gelände, Stadt, Wald, Himmel, Licht. `js/worker.js` erzeugt die Geometrie im Hintergrund.
- `js/landmarks.js`: von Hand gebaute Wahrzeichen, Zielliste, Weihnachtsmarkt.
- `js/plane.js`, `js/sleigh.js`: Flugzeug und Schlitten. `js/main.js`: Flug, Kamera, Anzeigen.
- `data/`: fertige Stadtdaten. `js/vendor/`: three.js 0.187 (MIT).

## Daten neu erzeugen

Nur nötig, wenn sich die Karte ändern soll. Python-Pakete: `pyarrow shapely numpy pillow rasterio pyproj scipy skia-python`.

    mkdir -p arbeit/d && cd arbeit
    python ../tools/fetch_osm.py && python ../tools/fetch_raster.py
    python ../tools/fetch_dgm.py        # rund 1,7 GB
    python ../tools/city.py ../data && python ../tools/texture.py ../data

Was geschätzt ist: Wo weder Höhe noch Geschosszahl kartiert sind, wird die Gebäudehöhe aus der Nachbarschaft abgeleitet. Fassadenfarben, Fenster und Gartenbäume sind weitgehend erfunden, die Wahrzeichen vereinfacht. Das Gelände stammt aus dem Laserscan des Landesamts (DGM1), nur das Umland außerhalb der 20 × 20 km ist gröber (30-m-Modell).

## Weihnachtsfilm

`film/` rendert aus derselben Stadt einen Film (1080 × 1350, 60 Bilder/s, 28,8 s). Voraussetzungen: Node mit Playwright, FFmpeg, fluidsynth mit FluidR3 GM, Schrift Inter Display, Python mit `numpy scipy soundfile mido opencv-python-headless pillow`.

    python3 -m http.server 8123 &
    node film/render.js arbeit/bilder 1080 1350 60 0 28.8
    mkdir -p arbeit/ton && python film/ton.py arbeit/ton
    python film/schnitt.py arbeit/bilder arbeit/ton 60 arbeit/film.mp4

Musik: „Jingle Bells“ (J. L. Pierpont, 1857, gemeinfrei), eigene Bearbeitung mit FluidR3 GM (MIT). Stimme: synthetisch, Piper mit Thorsten-Voice (CC0).

## Quellen

- Karten- und Gebäudedaten: © OpenStreetMap-Mitwirkende, Overture Maps Foundation (Release 2026-12-16), ODbL
- Gelände im Detailgebiet: Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0 (https://www.govdata.de/dl-de/by-2-0), DGM1, auf 10 m Gitter und 5 m Schattierung gemittelt
- Höhen des Umlands: Copernicus DEM GLO-30, © DLR e.V. 2010–2014 und © Airbus Defence and Space GmbH 2014–2018, bereitgestellt im Rahmen von Copernicus durch die Europäische Union und ESA
- Bodenfarben: enthält veränderte Copernicus-Sentinel-Daten 2026
