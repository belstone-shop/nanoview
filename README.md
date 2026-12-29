# NanoView

Schlanker, schneller Windows Foto-Viewer & Editor im Geiste von IrfanView – gebaut mit **Tauri v2**, **React**, **TypeScript** und **Rust** (~3,6 MB Installer). **Verfügbar auf Deutsch & Englisch** (automatische Spracherkennung, jederzeit in den Einstellungen umschaltbar).

> **English summary:** NanoView is a lightweight, fast Windows photo viewer & editor inspired by IrfanView. All viewing, cropping, adjustments, filters, printing, clipboard (`Ctrl+C`/`Ctrl+V`), multi-tab browsing, and exports (`JPG`/`PNG`/`WebP`/`TIFF`/`BMP`/`PDF`) run **100% locally and offline without any API key**. Optional AI image editing (powered by your own Gemini API key stored securely in Windows Credential Manager) is available in the *Repair* tab. No telemetry, no tracking. UI language auto-detects German/English and can be switched in **Settings**. Licensed under MIT.

## Highlights

- **Blitzschneller Viewer-Modus:** Startet ruhig und bildfüllend ohne ablenkende Leisten. Blättern im Ordner mit `←` / `→`, Mausrad-Zoom, Verschieben (Pan) bei Zoom > 100 %, Vollbild (`F11`), EXIF-Info (`i`) und Multi-Tab-Ansicht.
- **Single-Instance:** Weitere Bilder per Doppelklick aus dem Explorer oder E-Mail-Programmen öffnen sich automatisch als neuer Tab im selben Fenster.
- **Lokale Bildbearbeitung (100 % offline & kostenlos):**
  - Interaktiver Zuschnittrahmen mit weißen L-Ecken, Drittel-Raster & Seitenverhältnis-Presets
  - Begradigen, Drehen (90°), Spiegeln
  - Belichtung, Helligkeit, Kontrast, Sättigung, Wärme, Klarheit/Schärfe (inkl. Doppelklick-Reset)
  - 7 lokale Filter mit **Live-Vorschau-Thumbnails**
- **Zwischenablage & Drucken:** `Strg+C` kopiert das Bild, `Strg+V` fügt Screenshots als neuen Tab ein, `Strg+P` druckt sauber nur das Bild.
- **Speichern & Export:** `Strg+S` speichert direkt; `Strg+Umschalt+S` exportiert als **JPG, PNG, WebP, TIFF, BMP oder PDF** (inkl. optionaler Skalierung & Qualitätsregler).
- **Optionale KI-Bearbeitung (Nano Banana / Gemini API):** Im Tab *Reparieren* (Hintergrund entfernen, Objekte wegretuschieren, Qualität/Licht verbessern, freie Prompts, `Auto`/`1K`/`2K`/`4K`).

## Funktioniert komplett ohne KI / ohne API-Key

Alle Viewer-, Zuschnitt-, Filter-, Druck- und Exportfunktionen laufen **komplett lokal, offline und ohne API-Key**.

Falls du die optionalen KI-Funktionen nutzen möchtest:
1. Öffne [Google AI Studio](https://aistudio.google.com/apikey) und erstelle einen eigenen Gemini API-Key.
2. Klicke in NanoView oben rechts auf das **Zahnrad-Icon (Einstellungen)**.
3. Füge den Key ein und klicke auf **Speichern** – er wird verschlüsselt im **Windows Credential Manager** abgelegt.

## Datenschutz

Es werden **keine Daten gesammelt**, keine Telemetrie und kein Tracking durchgeführt. Deine Fotos verlassen deinen PC ausschließlich dann, wenn du aktiv eine KI-Aktion im Tab *Reparieren* startest (die API-Anfrage nutzt `store: false`).

## Windows SmartScreen-Hinweis

Da dies ein unsigniertes Open-Source-Release ist, kann Windows beim ersten Start des Installers eine **SmartScreen-Warnung** anzeigen. Klicke dort auf **„Weitere Informationen“ → „Trotzdem ausführen“**.

## Unterstützte Formate

`JPG` / `JPEG`, `PNG`, `WebP`, `TIFF` / `TIF`, `BMP`, `GIF`, `ICO` (Export zusätzlich als `PDF`).

## Tastenkürzel

| Taste | Aktion |
|---|---|
| `←` / `→` | Vorheriges / nächstes Bild im Ordner |
| `Strg+O` | Bild(er) in neuen Tabs öffnen |
| `Strg+W` | Aktiven Tab schließen |
| `Strg+E` | Bearbeitungsleiste ein-/ausblenden |
| `Strg+Z` / `Strg+Y` | Rückgängig / Wiederholen |
| `Strg+S` | Änderungen direkt speichern |
| `Strg+Umschalt+S` | Exportieren / Speichern unter |
| `Strg+P` | Bild drucken |
| `Strg+C` / `Strg+V` | Bild kopieren / aus Zwischenablage öffnen |
| `Strg+0` / `+` / `-` | Zoom zurücksetzen / vergrößern / verkleinern |
| `F11` | Vollbild umschalten |
| `Esc` | Dialog schließen |

## Selbst bauen

Voraussetzungen: **Node.js**, **Rust** (`rustup`), **Visual Studio C++ Build Tools** (MSVC) und **Edge WebView2**.

```bash
npm install
npm run tauri build
```

Die fertigen Dateien landen unter `src-tauri/target/release/bundle/`.

## Lizenz

[MIT License](LICENSE) © 2026 Milan Belic
