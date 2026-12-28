# Echter Flughafen Zürich

Die Dateien in `models/flughafen` stammen aus offenen Geodaten des Bundesamts für Landestopografie. Quelle: **© swisstopo** (Quellenangabe ist Pflicht und steht auch in der 3D-Ansicht).

| Datei | Inhalt | Quelle |
|---|---|---|
| `gebaeude.gz`, `daecher.gz` | Wände und Dächer von 5683 Gebäuden | swissBUILDINGS3D 3.0 (2025) |
| `flaechen.gz`, `g_*.webp`, `b_*.webp` | Boden: Beläge, gezeichnete Linien, Materialien (`linien.py`, `masken.py`, `bodentexturen.py`) | selbst erzeugt, Lage aus Kartendaten und swisstopo |
| `gelaende.gz` | Relief, auf dem Flugfeld eben | swissALTI3D |
| `baeume.gz` | Bäume mit Höhe | swissSURFACE3D Raster minus swissALTI3D |
| `region.gz`, `region.webp` | 32 x 32 km bis zum Horizont | DHM25/200, SWISSIMAGE |
| `f*.webp`, `r*.webp` | Fassaden und Dachmaterialien, selbst erzeugt | `fassaden.py` |
| `baum.webp`, `baum_n.webp` | Bäume mit Lichtrichtung und Durchlicht, selbst erzeugt | `baeume.py` |
| `boden.gz` | Tower, Fluggastbrücken, Bodenfahrzeuge, Dachaufbauten, selbst modelliert | `boden.py` |
| `dachaufbauten.gz` | Standorte der Dachaufbauten, frei verteilt | `scene.py` |

Die Dächer zeigen kein Luftbild. `scene.py` wählt pro Dach nur das passende Material (Kies, Grün, Folie, Bitumen, Metall, Ziegel, Solar) und den Farbton nach dem Luftbild. `boden3d.js` zeichnet Tower, Brücken und Fahrzeuge.

Ablauf (Arbeitsprotokoll, in einem leeren Ordner ausführen): Kachelliste nach `assets.json`, `dl.py`, `dl2.py`, `dl3.py`, Mosaike mit `mos.py`, Lage mit `reg.py` (Ergebnis `aff.npy`), Masken mit `karte_rendern.js` und `bmask.py`, dann `ground.py`, `far.py`, `scene.py`, `fassaden.py`. Das Einlesen der CityGML-Gebäude erzeugt die Dateien `g41.pkl` bis `g44.pkl`.

`ground.py` entfernt geparkte Flugzeuge: Die drei Jahrgänge werden angeglichen, der Median gebildet und Reste auf den Standplätzen durch Beton ersetzt.

`karte_linien.py` hat `map.svg` bereinigt: Falsche Verbindungsstriche an den Standplätzen (Zickzack) sind anhand der Luftbilder 2019, 2022 und 2025 entfernt, rote Sperrflächen sind wie auf den Bildern schräg schraffiert. Danach `linien.py` laufen lassen.
