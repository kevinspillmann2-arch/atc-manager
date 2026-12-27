# Flugzeugmodelle aus Blender

`aircraft.py` baut A320, A320neo (`A20N`) und 737-800 (`B738`) aus Massen und Profilkurven und exportiert sie als `.blend` und `.glb`.

```bash
pip install bpy numpy scipy pillow
python aircraft.py A320 out
cp out/A320.glb ../../models/
```

`python render.py out/A320.blend bild.png hero 1600 48` rendert ein Vorschaubild (Ansichten: side, hero, nose, noseside, engine, rear, top, front, gear, wing, below).

- Alle Masse stehen in `SPEC`. Fahrwerk, Klappen und Spoiler sind eigene Objekte, damit das Spiel sie bewegen kann.
- `aircraft-glb.js` lädt die Modelle und färbt sie pro Airline. Aus der Ferne und als Reserve dienen die einfachen Modelle aus `models3d.js`.
- Die Masse in `models3d.js` (`SPEC`) müssen zu denen hier passen, weil Lichter, Bodenfahrzeuge und Fahrwerksposition davon abhängen.
