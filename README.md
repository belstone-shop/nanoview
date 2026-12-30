# NanoView

[![Latest Release](https://img.shields.io/github/v/release/belstone-shop/nanoview?style=flat-square&color=5e9fe0)](https://github.com/belstone-shop/nanoview/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-2c2c2a?style=flat-square)](#)
[![Installer Size](https://img.shields.io/badge/installer-3.6%20MB-5e9fe0?style=flat-square)](https://github.com/belstone-shop/nanoview/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

A lightweight, fast Windows photo viewer & editor in the spirit of IrfanView — built with **Tauri v2**, **React**, **TypeScript**, and **Rust** (~3.6 MB installer). Available in **English and German** (auto-detected on first launch, switchable anytime in Settings).

**[⬇ Download Latest Release (Windows x64)](https://github.com/belstone-shop/nanoview/releases/latest)**

## Screenshots

![NanoView Crop Mode](docs/screenshot-crop.jpg)

![NanoView Style Filters](docs/screenshot-style.jpg)

## Highlights

- **Fast, distraction-free Viewer mode:** Opens clean and focused on your photo. Browse folders with `←` / `→`, scroll-wheel zoom, click-and-drag panning when zoomed in (> 100%), fullscreen (`F11`), EXIF info (`i`), and multi-tab browsing.
- **Single-instance tabs:** Double-clicking additional photos from Windows Explorer or email clients automatically opens them as new tabs inside the same window.
- **100% local & offline editing (no API key required):**
  - Interactive crop frame with slim white L-corner handles, rule-of-thirds grid, and aspect ratio presets
  - Straighten, rotate (90°), and flip
  - Exposure, brightness, contrast, saturation, warmth, and clarity/sharpness (double-click any slider or label to reset to 0)
  - 7 local filters with **live preview thumbnails**
- **Clipboard & Print:** `Ctrl+C` copies the current image, `Ctrl+V` pastes screenshots straight into a new tab, and `Ctrl+P` prints cleanly without UI chrome.
- **Save & Export:** `Ctrl+S` saves directly to the open file; `Ctrl+Shift+S` exports as **JPG, PNG, WebP, TIFF, BMP, or PDF** (with optional resizing and quality slider).
- **Optional AI editing (Nano Banana / Gemini API):** In the *Repair* tab — remove backgrounds, clean up distractions, enhance quality/daylight, or run custom prompts with selectable resolution (`Auto` / `1K` / `2K` / `4K`).

## Works completely offline without AI

All viewing, cropping, adjustment, filter, printing, clipboard, and export features run **100% locally, offline, and without any API key**.

If you want to use the optional AI features:
1. Open [Google AI Studio](https://aistudio.google.com/apikey) and create a Gemini API key.
2. In NanoView, click the **gear icon (Settings)** in the top right.
3. Paste your key and click **Save** — it is stored encrypted in the **Windows Credential Manager**.

## Privacy

No telemetry, no tracking, and no data collection. Your photos only leave your PC when you actively trigger an AI action in the *Repair* tab (requests use `store: false`).

## Windows SmartScreen Notice

Because this open-source release is unsigned, Windows may display a **SmartScreen warning** on first launch. Click **More info → Run anyway**.

## Supported Formats

`JPG` / `JPEG`, `PNG`, `WebP`, `TIFF` / `TIF`, `BMP`, `GIF`, `ICO` (export also supports `PDF`).

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `←` / `→` | Previous / next image in folder |
| `Ctrl+O` | Open image(s) in new tab(s) |
| `Ctrl+W` | Close active tab |
| `Ctrl+E` | Toggle edit sidebar |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |
| `Ctrl+S` | Save changes directly |
| `Ctrl+Shift+S` | Export / Save as |
| `Ctrl+P` | Print image |
| `Ctrl+C` / `Ctrl+V` | Copy image / paste image into new tab |
| `Ctrl+0` / `+` / `-` | Reset zoom / zoom in / zoom out |
| `F11` | Toggle fullscreen |
| `Esc` | Close dialog |

## Building from Source

Prerequisites: **Node.js**, **Rust** (`rustup`), **Visual Studio C++ Build Tools** (MSVC), and **Edge WebView2**.

```bash
npm install
npm run tauri build
```

Built installers are placed in `src-tauri/target/release/bundle/`.

## License

[MIT License](LICENSE) © 2026 Milan Belic
