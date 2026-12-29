# ATC Manager – Zürich Tower

Tower-Simulator für den Flughafen Zürich (LSZH): Pushback, Rollen über die echten Rollwege, Pistenkreuzungen, Start- und Landefreigaben per Funk (Push-to-Talk) oder Knopfdruck.

**Jetzt spielen:** https://kevinspillmann2-arch.github.io/atc-manager/

Spracherkennung: Chrome oder Edge. Kartendaten: X-Plane Scenery Gateway (Community-Daten LSZH). 3D-Gebäude, Gelände und Luftbilder: © swisstopo.

## Herunterladen

**Windows-Programm:** https://kevinspillmann2-arch.github.io/atc-manager/#windows öffnen und auf **⬇ Für Windows herunterladen** klicken (Windows 10/11, 64 Bit).

Eigenes Fenster, Symbol auf dem Desktop, läuft auch ohne Internet. Das Programm ist nicht signiert, deshalb warnt Windows beim ersten Start: *Weitere Informationen* → *Trotzdem ausführen*.

**Updates kommen von selbst:** Beim Start und alle 10 Minuten schaut das Programm nach einer neuen Version auf der Webseite, lädt nur die geänderten Dateien, prüft sie und setzt sie beim nächsten Start ein. Startet eine Version zweimal nicht, gilt wieder die letzte gute.

**Mac, Handy, Tablet:** auf der Spielseite oben auf **⬇ Download**, dort steht, wie man das Spiel als Web-App installiert.

## Pilotenstimmen
Die Piloten sprechen mit zwölf englischen KI-Stimmen (Kokoro-82M), berechnet auf der eigenen Grafikkarte. Das Modell (rund 330 MB) lädt beim ersten Start von Hugging Face und bleibt gespeichert. Ohne passende Grafikkarte nimmt das Spiel eine englische Stimme des Geräts oder rechnet langsamer auf dem Prozessor. Eine nicht englische Stimme liest nie vor. Umstellen: Einstellungen → Stimmen.

## Ansicht
Das Spiel startet in 3D: Tower-Sicht aus der Kanzel (Fernglas-Zoom mit dem Mausrad), freie Kamera oder eine Kamera, die einem Flugzeug folgt. Mit **🗺 2D** wechselst du zur Karte, das Spiel merkt sich die Wahl. **Dunkel** zeigt die 2D-Radarkarte. Ohne 3D-fähige Grafik läuft das Spiel in 2D.

## Grafik und Wetter
`grafik.js` zeichnet das 3D-Bild in mehreren Schritten: Szene mit hohem Helligkeitsumfang und Tiefe, globale Beleuchtung im Bildraum (Licht und Farbe naher Flächen), Spiegelungen auf nassem Boden, volumetrische Wolken mit Schatten, Dunst und Bloom. Der Himmel ist berechnet (Streuung des Sonnenlichts an Luft, Dunst und Ozon), Entferntes verblasst in der Luft. Zum Schluss kommen Kantenglättung über mehrere Bilder (TAA), automatische Belichtung und eine Filmkurve (AgX) mit gedämpftem Grün. Dazu kommen zwei Schattenkarten (nah und weit) und Partikel für Regen, Gischt, Reifenrauch und Wirbel an den Flügelspitzen. Entfernte Flugzeuge, Fahrzeuge und Bäume werden per Instancing gezeichnet.

Unter **Einstellungen → Grafik** gibt es Ultra, Hoch, Mittel und Niedrig (ohne Effekte). *Automatisch* beginnt mit Hoch, auf Handys mit Niedrig, und geht eine Stufe zurück, wenn das Bild dauerhaft ruckelt. **Einstellungen → Auflösung** rechnet das Bild feiner als der Bildschirm (bis 200 %, höchstens rund 15 Millionen Bildpunkte). **Einstellungen → Wetter** wählt Schön, Wolkig, Regen, Gewitter, Nebel oder Wechselhaft. Das Wetter ändert Aussehen und ATIS, nicht den Verkehr.

Glasfassaden rechnet `glas` in `licht.js`: Hinter jeder Scheibe liegt ein Raum mit Decke, Lampen, Möbeln und Storen, das Glas spiegelt den Himmel, unten liegt an den Docks ein Vorfeldgeschoss mit Toren und Türen. Das Airside Center (blaues Glas, Lamellen, Schriftzug, silberne Dachkante) und das grüne Dock E sind nach Fotos gestaltet. Handys und die einfache Ansicht behalten die gemalten Fenster.

Der Boden kommt ohne Luftbild aus: `airport3d.js` rechnet Wiesen mit trockenen Stellen, Klee und Mähspuren und einen gebrauchten Belag mit Flickstellen, Flecken, Reifenspuren und bewachsenen Fugen. Rund um die Kamera stehen einzelne Grashalme, die sich im Wind bewegen (ab Stufe Mittel, nicht auf Handys).

Die Fenster sind echte Öffnungen mit durchsichtigem Glas (`scheibe` in `licht.js`). Dahinter liegen Cockpit mit Piloten und Kabine mit Sitzen (`tools/blender/innen.py`); aus der Ferne zeigt das Spiel eine geschlossene, leichte Fassung. Die Instrumente der Bodenfahrzeuge baut `fahrzeuge3d.js`.

Verkehr am Boden (`traffic` in `index.html`): Jedes Flugzeug reserviert den Platz vor sich in seiner echten Form und rollt nur, wo frei ist. Es kennt Rechtsvortritt, Einfädeln, Gegenverkehr und freizuhaltende Kreuzungen. Wer feststeckt, sucht einen anderen Weg, weicht seitlich aus oder wird vom Schlepper zurückgezogen (`untangle`). Beladen wird nur nach der Ankunft und vor dem Abflug (`services`).

Eine Anfrage erscheint erst (Fähnchen, Streifen, Etikett), wenn der Pilot sie über Funk gesprochen hat (`pilot`, `rq`). Der Pushback (`pushOpts`) führt gerade vom Gate weg und im Bogen auf die Rolllinie dahinter; der Schlepper wartet, solange der Weg belegt ist (`pushBlock`).

Jede Ankunft zeigt ihre zugewiesene Parkposition: im Streifen, im Bedienfeld, am Flugzeug und als Schild am Ziel. Auf der Minimap sind alle Flugzeuge zu sehen: blau am Gate (Pushback nötig), grün auf einer Parkposition (rollt selbst weg), orange unterwegs.

Türen und Frachttore sind eigene Teile der Modelle (`openings` in `tools/blender/aircraft.py`). Sie stehen offen, solange die Fahrzeuge am Flugzeug sind (`doors` in `view3d.js`).

`lackierung.js` malt die Lackierungen aller 18 Airlines (Schriftzug, Leitwerk, Rumpf, Triebwerke) als Texturen, gezeichnet nach Fotos echter Flugzeuge, ohne Logo-Dateien. Lage und Breite der Schriftzüge und die Umrisse der Leitwerke sind an den Fotos gemessen. Zwei mitgelieferte Schriften (Caprasimo, Kanit) stehen unter der SIL Open Font License, siehe `lizenzen/`. Die Marken gehören den Airlines; das Spiel ist kein Produkt dieser Firmen.

`licht.js` rechnet den Stand von Sonne und Mond über Zürich zur Spieluhr oder zur gewählten **Tageszeit** (Morgen, Tag, Abend, Nacht). Nachts leuchten Fenster, Strassenlampen, Lichtmasten und Scheinwerfer. Dieselbe Datei enthält den Schmutz an Flugzeugen, Fahrzeugen und Wänden. Die Bäume (`models/flughafen/baum*.webp`) erzeugt `tools/flughafen/baeume.py`; heisse Abgase lassen das Bild hinter den Triebwerken flimmern (`grafik.js`).

## Neue Version veröffentlichen
1. Dateien ändern, bei neuen Dateien im Hauptordner auch die Liste in `sw.js` ergänzen und dort die Nummer in `atc-v…` erhöhen.
2. `node tools/version.js` aufrufen. Das schreibt `version.json`. **Ohne diesen Schritt bekommt das Windows-Programm kein Update.**
3. Alles nach `main` übernehmen.

Einen neuen Installer braucht es nur, wenn sich `desktop/main.js`, `desktop/spiel.js`, `desktop/preload.js` oder Electron ändern: `version` in `desktop/package.json` erhöhen, dann `cd desktop && npm install && npm run release`. Das legt den Installer in Stücken nach `desktop/setup/`, der Knopf im Spiel setzt sie zusammen und prüft die Prüfsumme. Die Stücke sind rund 127 MB gross, deshalb nur bei Bedarf neu erzeugen. `appId` und `name` nie ändern.

Prüfen: `node desktop/test/updates.js` und `xvfb-run -a node desktop/test/programm.js` (nach `node desktop/prepare.js`).

## Werkzeuge
`tools/blender` Flugzeuge, `tools/fahrzeuge` Bodenfahrzeuge, `tools/flughafen` Flughafen und Boden.
