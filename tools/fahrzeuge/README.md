# Bodenfahrzeuge

Jedes Fahrzeug ist ein eigenes Blender-Modell in `fahrzeuge.py`, gebaut mit den Bauteilen aus `kit.py`. `backen.py` macht daraus Texturen und Dateien.

```
python bauen.py treppe AUSGABE        # Modell bauen (braucht das Python-Paket bpy)
python ansicht.py AUSGABE/treppe.glb bild.png 40 15
node packen.mjs AUSGABE/treppe.glb ../../models/fahrzeuge/treppe.glb
```

Fahrzeuge: treppe, foerderband, gepaeckschlepper, gepaeckwagen, containerwagen, lader, catering, tankwagen, strom, schlepper, bus, wcwagen, person. In Blender zeigt vorne nach +y, im Spiel nach −z. Platziert werden sie in `fahrzeuge3d.js`.
