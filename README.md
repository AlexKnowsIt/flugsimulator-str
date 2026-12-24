# Rundflug Stuttgart

Flugsimulator im Browser: mit einem Propellerflugzeug über Stuttgart und die Region fliegen, am Tag, im Sonnenuntergang oder als Weihnachtsflug mit Rentierschlitten.

Das Detailgebiet umfasst 20 × 28 km: Kessel, Feuerbach, Zuffenhausen, Ludwigsburg mit Residenzschloss, Favorite und Monrepos, Bad Cannstatt, Untertürkheim mit Grabkapelle, Fellbach, die Filder mit Flughafen und Schloss Solitude. Dahinter folgt gröberes Umland bis zur Schwäbischen Alb.

**▶ Direkt spielen: https://alexknowsit.github.io/flugsimulator-str/**

[![Flug über die Innenstadt mit Altem und Neuem Schloss](docs/innenstadt.jpg)](https://alexknowsit.github.io/flugsimulator-str/)

| | |
| --- | --- |
| ![Der Fernsehturm über dem Wald, am Tag](docs/fernsehturm.jpg) <br> Fernsehturm | ![Grabkapelle und Weinberge im Abendlicht](docs/grabkapelle.jpg) <br> Grabkapelle im Sonnenuntergang |
| ![Residenzschloss Ludwigsburg mit Schlossgarten](docs/ludwigsburg.jpg) <br> Residenzschloss Ludwigsburg | ![Rentierschlitten über der verschneiten Innenstadt bei Nacht](docs/weihnachten.jpg) <br> Weihnachtsflug |
| ![Wohnviertel in Feuerbach mit Gauben, Schornsteinen und parkenden Autos](docs/feuerbach.jpg) <br> Tiefflug über Feuerbach | ![Startbildschirm mit den drei Flugarten und der Tastenbelegung](docs/start.jpg) <br> Startbildschirm |

## Ausprobieren

Das Spiel läuft über GitHub Pages direkt im Browser, ohne Installation und ohne Anmeldung:

1. https://alexknowsit.github.io/flugsimulator-str/ öffnen, in einem aktuellen Chrome, Edge, Firefox oder Safari.
2. Warten, bis „Bereit.“ erscheint. Beim ersten Mal werden rund 46 MB geladen (Grafikstufe „Niedrig“: 37 MB), auf dem Handy also am besten im WLAN.
3. „Am Tag fliegen“, „Im Sonnenuntergang fliegen“ oder „Weihnachtsflug mit Rentierschlitten“ wählen.
4. Über „Ziele“ (Taste Z) geht es direkt zu einer Sehenswürdigkeit.

Auf dem Handy steuert der runde Knopf links das Flugzeug, + und − regeln das Tempo. Im Querformat ist die Sicht am besten.

<img src="docs/handy-quer.jpg" alt="Handyansicht im Querformat mit Steuerknopf und Tempotasten" height="270"> <img src="docs/handy-hoch.jpg" alt="Handyansicht im Hochformat" height="270">

### Eigene Kopie auf GitHub Pages

1. Dieses Repository forken.
2. Im Fork unter **Settings → Pages** als Source „Deploy from a branch“ wählen, dazu den Branch `main` und den Ordner `/ (root)`, dann speichern.
3. Nach einigen Minuten steht die Seite unter `https://<benutzername>.github.io/flugsimulator-str/`. Jeder weitere Push auf `main` aktualisiert sie automatisch.

### Lokal starten

Die Seite braucht einen Webserver (kein Doppelklick auf `index.html`), sonst nichts:

    python3 -m http.server 8000

Danach http://localhost:8000 öffnen. Jeder andere statische Webspace funktioniert ebenso.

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
- `js/near.js`: Nahbereich rund um das Flugzeug mit scharfen Straßen und Wegen, Verkehr, parkenden Autos, Laternen, Hecken und feineren Bäumen. Weiter weg wird davon nichts berechnet, deshalb bleibt die Bildrate stabil.
- `js/landmarks.js`: von Hand gebaute Wahrzeichen, Zielliste, Weihnachtsmarkt.
- `js/plane.js`, `js/sleigh.js`: Flugzeug und Schlitten. `js/main.js`: Flug, Kamera, Anzeigen.
- `data/`: fertige Stadtdaten. `js/vendor/`: three.js 0.187 (MIT).

## Daten neu erzeugen

Nur nötig, wenn sich die Karte ändern soll. Python-Pakete: `pyarrow shapely numpy pillow rasterio pyproj scipy skia-python`.

    mkdir -p arbeit/d && cd arbeit
    python ../tools/fetch_osm.py && python ../tools/fetch_raster.py
    python ../tools/fetch_dgm.py        # rund 2,1 GB
    python ../tools/city.py ../data && python ../tools/detail.py ../data && python ../tools/texture.py ../data

Was geschätzt ist: Wo weder Höhe noch Geschosszahl kartiert sind, wird die Gebäudehöhe aus der Nachbarschaft abgeleitet. Fassaden, Fenster, Gauben, Solaranlagen, Autos und Gartenbäume sind weitgehend erfunden, die Wahrzeichen vereinfacht. Straßen, Wege, Hecken, Mauern und Laternen stammen aus OpenStreetMap, ihre Breiten sind meist geschätzt. Das Gelände stammt aus dem Laserscan des Landesamts (DGM1), nur das Umland außerhalb der 20 × 28 km ist gröber (30-m-Modell).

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

## Lizenz

Der eigene Code, die Texte und die Screenshots stehen unter der [PolyForm Noncommercial License 1.0.0](LICENSE). Kopieren, ändern und weitergeben ist für nicht kommerzielle Zwecke erlaubt, kommerzielle Nutzung nicht. Wer Kopien weitergibt, muss die Lizenz und die Zeile aus [NOTICE](NOTICE) mitgeben. Maßgeblich ist der englische Lizenztext. Anfragen zur kommerziellen Nutzung bitte als Issue in diesem Repository.

Ausgenommen sind fremde Bestandteile, für sie gelten die Bedingungen ihrer Urheber:

- Daten in `data/`: die unter [Quellen](#quellen) genannten Lizenzen. Die aus OpenStreetMap und Overture abgeleiteten Daten stehen unter der [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), die auch kommerzielle Nutzung erlaubt.
- three.js in `js/vendor/`: MIT, siehe [THREE-LICENSE](js/vendor/THREE-LICENSE)
- `film/stimme.wav`: erzeugt mit Piper und Thorsten-Voice (CC0)
