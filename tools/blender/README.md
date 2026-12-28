# Flugzeugmodelle aus Blender

`aircraft.py` baut alle 19 Flugzeugtypen des Spiels und exportiert sie als `.blend` und `.glb`.

```bash
pip install bpy numpy scipy pillow
python aircraft.py A320 out
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
node compress.mjs out/A320.glb ../../models/A320.glb
python sync_game.py
```

- `aircraft.py`: Geometrie und Texturen, dazu die Masse von A320, A320neo und 737-800
- `innen.py`: Fensteröffnungen, Cockpit und Kabine. Jeder Typ wird zweimal gebaut: mit Innenraum und als `<TYP>_far.glb` ohne.
- `fleet.py`: die übrigen Typen (Flugzeugfamilien, Flügelspitzen, Triebwerke)
- `measured.py`, `profiles.json`: Masse und Rumpfumrisse aus den öffentlichen Flughafen-Planungsunterlagen der Hersteller. Für A220 und A380 lag keine Zeichnung vor, sie beruhen auf den Hauptabmessungen. Die Nasen von A220, A350 und A380 sind an Seitenfotos echter Flugzeuge gemessen. Die Unterkante der Frontscheiben fällt nie zur Mitte hin ab (`windows` in `aircraft.py`).
- `sync_game.py`: überträgt Höhe, Flügel, Fahrwerk, Triebwerke und Türen nach `models3d.js`
- `render.py out/A320.blend bild.png hero 1600 48`: Vorschaubild (side, hero, nose, noseside, glass, cabin, engine, rear, top, front, gear, wing, below)

`aircraft-glb.js` lädt im Spiel nur die gerade benötigten Typen und färbt sie pro Airline. Aus der Ferne erscheint `<TYP>_f.glb`, eine leichtere Fassung desselben Modells (erzeugt von `compress.mjs`). Nur wenn eine Datei nicht geladen werden kann, erscheint das einfache Modell aus `models3d.js`. `steerNose` lenkt, die `wheel*`-Teile drehen sich.
