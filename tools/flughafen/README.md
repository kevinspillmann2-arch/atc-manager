# Echter Flughafen Zürich

Die Dateien in `models/flughafen` stammen aus offenen Geodaten des Bundesamts für Landestopografie. Quelle: **© swisstopo** (Quellenangabe ist Pflicht und steht auch in der 3D-Ansicht).

| Datei | Inhalt | Quelle |
|---|---|---|
| `gebaeude.gz` | 5683 Gebäude mit Dachformen | swissBUILDINGS3D 3.0 (2025) |
| `flughafen.webp`, `flughafen_s.webp`, `nord.webp`, `umgebung.webp` | Boden und Dächer | SWISSIMAGE 2019, 2022, 2025 |
| `gelaende.gz` | Relief, auf dem Flugfeld eben | swissALTI3D |
| `baeume.gz` | Bäume mit Höhe | swissSURFACE3D Raster minus swissALTI3D |
| `region.gz`, `region.webp` | 32 x 32 km bis zum Horizont | DHM25/200, SWISSIMAGE |
| `f*.webp`, `baum.webp` | Fassaden und Bäume, selbst erzeugt | `fassaden.py` |

Ablauf (Arbeitsprotokoll, in einem leeren Ordner ausführen): Kachelliste nach `assets.json`, `dl.py`, `dl2.py`, `dl3.py`, Mosaike mit `mos.py`, Lage mit `reg.py` (Ergebnis `aff.npy`), Masken mit `karte_rendern.js` und `bmask.py`, dann `ground.py`, `far.py`, `scene.py`, `fassaden.py`. Das Einlesen der CityGML-Gebäude erzeugt die Dateien `g41.pkl` bis `g44.pkl`.

`ground.py` entfernt geparkte Flugzeuge: Die drei Jahrgänge werden angeglichen, der Median gebildet und Reste auf den Standplätzen durch Beton ersetzt.
