export type Lang = "de" | "en";

const STORAGE_KEY = "nanoview_lang";

export function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "de" || saved === "en") return saved;
  } catch {
    // ignore storage errors
  }
  const nav = (typeof navigator !== "undefined" ? navigator.language : "de").toLowerCase();
  return nav.startsWith("de") ? "de" : "en";
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export interface Strings {
  // Toolbar
  openTooltip: string;
  edit: string;
  editTooltip: string;
  rotate90Tooltip: string;
  undoTooltip: string;
  redoTooltip: string;
  resetAllTooltip: string;
  compareTooltip: string;
  printTooltip: string;
  save: string;
  saveTooltip: string;
  export: string;
  exportTooltip: string;
  settingsTooltip: string;
  aboutTooltip: string;
  closeTabTooltip: string;
  addTabTooltip: string;

  // Empty state
  emptyTitle: string;
  emptyBodyBefore: string;
  emptyBodyAfter: string;
  chooseImage: string;

  // Stage / status
  ready: string;
  prevImageTooltip: string;
  nextImageTooltip: string;
  aiWorking: string;
  exifTooltip: string;
  zoomResetTooltip: string;
  zoomOutTooltip: string;
  zoomInTooltip: string;
  fullscreenTooltip: string;
  historyTooltip: string;

  // Sidebar tabs
  tabCrop: string;
  tabEnhance: string;
  tabRepair: string;
  tabStyle: string;

  // Crop tab
  straighten: string;
  resetDoubleClickTitle: string;
  rotateAndFlip: string;
  rotateLeftTooltip: string;
  rotateRightTooltip: string;
  flipHTooltip: string;
  flipVTooltip: string;
  aspectRatio: string;
  ratioFree: string;
  ratioOriginal: string;
  ratioSquare: string;
  applyCrop: string;
  resetCropFrame: string;
  cropHint: string;

  // Enhance tab
  exposure: string;
  brightness: string;
  contrast: string;
  saturation: string;
  warmth: string;
  clarity: string;
  resetAdjustments: string;
  enhanceHint: string;

  // Repair tab
  quickActions: string;
  presetRemoveBg: string;
  presetRemoveObjects: string;
  presetEnhanceQuality: string;
  presetDaylight: string;
  customPrompt: string;
  promptPlaceholder: string;
  applyWithAi: string;
  aiProcessingBtn: string;
  model: string;
  resolution: string;
  sizeAuto: string;
  size1K: string;
  size2K: string;
  size4K: string;
  modelStandard: string;
  modelLite: string;
  modelPro: string;
  aiPrivacyHint: string;
  promptEmptyError: string;

  // Style tab
  localFiltersTitle: string;
  filterOriginal: string;
  filterBw: string;
  filterVivid: string;
  filterWarm: string;
  filterCool: string;
  filterVintage: string;
  filterHighContrast: string;

  // Toasts
  loadingImage: string;
  tabActivated: (name: string) => string;
  imageLoadFailed: (name: string) => string;
  imageRenderFailed: string;
  copiedToClipboard: string;
  copyFailed: (err: string) => string;
  noClipboardImage: string;
  openingPrint: string;
  croppedToast: (w: number, h: number) => string;
  resetDone: string;
  savedToast: (name: string) => string;
  saveFailed: (err: string) => string;
  aiAppliedToast: string;
  aiFailedToast: string;
  exportedToast: (path: string) => string;
  apiKeySavedToast: string;
  skippedNotImage: (name: string) => string;

  // Export Modal
  exportTitle: string;
  fileFormat: string;
  webpLosslessHint: string;
  quality: string;
  resolutionOptional: string;
  keepRatio: string;
  widthPx: string;
  heightPx: string;
  invalidDimError: string;
  exportOriginalSafeHint: string;
  cancel: string;
  exporting: string;
  saveAs: string;
  defaultEditedSuffix: string;

  // Settings Modal
  settingsTitle: string;
  languageLabel: string;
  apiKeyLabel: string;
  apiKeyOfflineBold: string;
  apiKeyOfflineRest: string;
  apiKeyStepsTitle: string;
  apiKeyStep1: string;
  apiKeyStep2: string;
  apiKeyStep3: string;
  apiKeySavedSecure: string;
  developerLabel: string;
  historyBtn: string;
  close: string;

  // Exif Modal
  exifTitle: string;
  exifFile: string;
  exifFormat: string;
  exifDimensions: string;
  exifSize: string;
  exifNone: string;

  // About Modal
  aboutTitle: string;
  aboutSubtitle: string;
  aboutDeveloper: string;
  privacyTitle: string;
  privacyText: string;
}

const DE: Strings = {
  openTooltip: "Bild(er) öffnen (Strg+O)",
  edit: "Bearbeiten",
  editTooltip: "Bearbeitungsleiste ein-/ausblenden (Strg+E)",
  rotate90Tooltip: "90° drehen",
  undoTooltip: "Rückgängig (Strg+Z)",
  redoTooltip: "Wiederholen (Strg+Y)",
  resetAllTooltip: "Alles zurücksetzen",
  compareTooltip: "Gedrückt halten: Original vergleichen",
  printTooltip: "Drucken (Strg+P)",
  save: "Speichern",
  saveTooltip: "Änderungen speichern (Strg+S)",
  export: "Exportieren",
  exportTooltip: "Exportieren / Speichern unter (Strg+Umschalt+S)",
  settingsTooltip: "Einstellungen & Sprache",
  aboutTooltip: "Über NanoView & Versionshistorie",
  closeTabTooltip: "Tab schließen (Strg+W)",
  addTabTooltip: "Weiteres Bild in neuem Tab öffnen (Strg+O)",

  emptyTitle: "Foto öffnen, einfügen oder hierher ziehen",
  emptyBodyBefore:
    "JPG, PNG, WebP, TIFF, BMP, GIF & ICO. Mehrere Bilder öffnen sich in Tabs; Screenshots kannst du direkt mit ",
  emptyBodyAfter: " einfügen.",
  chooseImage: "Bild auswählen",

  ready: "Bereit",
  prevImageTooltip: "Vorheriges Bild (←)",
  nextImageTooltip: "Nächstes Bild (→)",
  aiWorking: "Nano Banana arbeitet…",
  exifTooltip: "Bildinfos & EXIF",
  zoomResetTooltip: "Auf 100% / Einpassen zurücksetzen (Strg+0)",
  zoomOutTooltip: "Verkleinern (Strg+-)",
  zoomInTooltip: "Vergrößern (Strg++)",
  fullscreenTooltip: "Vollbild (F11)",
  historyTooltip: "Versionshistorie anzeigen",

  tabCrop: "Zuschneiden",
  tabEnhance: "Anpassen",
  tabRepair: "Reparieren",
  tabStyle: "Stil",

  straighten: "Begradigen",
  resetDoubleClickTitle: "Doppelklick zum Zurücksetzen",
  rotateAndFlip: "Drehen & Spiegeln",
  rotateLeftTooltip: "90° nach links drehen",
  rotateRightTooltip: "90° nach rechts drehen",
  flipHTooltip: "Horizontal spiegeln",
  flipVTooltip: "Vertikal spiegeln",
  aspectRatio: "Seitenverhältnis",
  ratioFree: "Frei",
  ratioOriginal: "Original",
  ratioSquare: "Quadrat",
  applyCrop: "Zuschnitt anwenden",
  resetCropFrame: "Rahmen auf ganzes Bild",
  cropHint: "Ziehe an den Ecken oder Kanten direkt im Bild. Doppelklick auf „Begradigen“ setzt auf 0° zurück.",

  exposure: "Belichtung",
  brightness: "Helligkeit",
  contrast: "Kontrast",
  saturation: "Sättigung",
  warmth: "Wärme",
  clarity: "Klarheit / Schärfe",
  resetAdjustments: "Anpassungen zurücksetzen",
  enhanceHint: "Tipp: Doppelklick auf einen Regler oder Namen setzt diesen Wert auf 0 zurück.",

  quickActions: "Schnell-Aktionen",
  presetRemoveBg: "Hintergrund entfernen",
  presetRemoveObjects: "Störende Objekte weg",
  presetEnhanceQuality: "Qualität verbessern",
  presetDaylight: "Tageslicht optimieren",
  customPrompt: "Eigene Anweisung",
  promptPlaceholder: "z. B. Entferne das Auto im Hintergrund und mache den Himmel freundlicher…",
  applyWithAi: "Mit KI anwenden",
  aiProcessingBtn: "Wird bearbeitet…",
  model: "Modell",
  resolution: "Auflösung",
  sizeAuto: "Auto",
  size1K: "1K (Schnell)",
  size2K: "2K (Hoch)",
  size4K: "4K (Ultra)",
  modelStandard: "Nano Banana 2.1 (Standard)",
  modelLite: "Nano Banana 2 Lite (Schnell)",
  modelPro: "Nano Banana Pro (Premium)",
  aiPrivacyHint: "Das Bild wird erst beim Klick auf eine KI-Aktion an die Gemini API gesendet (store: false).",
  promptEmptyError: "Bitte gib eine kurze Anweisung ein oder wähle eine Schnell-Aktion.",

  localFiltersTitle: "Lokale Filter (sofort & offline)",
  filterOriginal: "Original",
  filterBw: "Schwarzweiß",
  filterVivid: "Lebendig",
  filterWarm: "Warm",
  filterCool: "Kalt",
  filterVintage: "Vintage",
  filterHighContrast: "Kontrastreich",

  loadingImage: "Lade Bild…",
  tabActivated: (n) => `Tab aktiviert: ${n}`,
  imageLoadFailed: (n) => `Bild konnte nicht geladen werden: ${n}`,
  imageRenderFailed: "Bild konnte nicht angezeigt werden.",
  copiedToClipboard: "Bild in Zwischenablage kopiert (Strg+C).",
  copyFailed: (e) => `Kopieren fehlgeschlagen: ${e}`,
  noClipboardImage: "Kein Bild in der Zwischenablage gefunden.",
  openingPrint: "Öffne Druckdialog…",
  croppedToast: (w, h) => `Zugeschnitten auf ${w} × ${h} px (Strg+Z zum Rückgängigmachen).`,
  resetDone: "Alle Änderungen zurückgesetzt.",
  savedToast: (n) => `Gespeichert: ${n}`,
  saveFailed: (e) => `Speichern fehlgeschlagen: ${e}`,
  aiAppliedToast: "KI-Bearbeitung angewendet (Undo mit Strg+Z möglich).",
  aiFailedToast: "KI-Bearbeitung fehlgeschlagen.",
  exportedToast: (p) => `Exportiert: ${p}`,
  apiKeySavedToast: "Gemini API-Key gespeichert.",
  skippedNotImage: (n) => `Übersprungen (kein Bild): ${n}`,

  exportTitle: "Exportieren & Speichern",
  fileFormat: "Dateiformat",
  webpLosslessHint: "WebP wird aktuell verlustfrei gespeichert.",
  quality: "Qualität",
  resolutionOptional: "Auflösung (optional skalieren)",
  keepRatio: "Proportionen behalten",
  widthPx: "Breite (px)",
  heightPx: "Höhe (px)",
  invalidDimError: "Bitte gültige Pixelwerte zwischen 1 und 16.384 eingeben.",
  exportOriginalSafeHint: "Das Original bleibt unangetastet – es wird immer eine neue Datei gespeichert.",
  cancel: "Abbrechen",
  exporting: "Exportiere…",
  saveAs: "Speichern unter…",
  defaultEditedSuffix: "_bearbeitet",

  settingsTitle: "Einstellungen · NanoView",
  languageLabel: "Sprache / Language",
  apiKeyLabel: "Gemini API-Key (optional, nur für KI-Tab)",
  apiKeyOfflineBold: "Offline-Viewer & lokale Bearbeitung brauchen keinen Key.",
  apiKeyOfflineRest:
    " Ein Key wird ausschließlich verschlüsselt im Windows Credential Manager abgelegt und nur verwendet, wenn du aktiv eine KI-Aktion im Tab „Reparieren“ startest.",
  apiKeyStepsTitle: "Key in 3 Schritten (optional):",
  apiKeyStep1: "1. Google AI Studio öffnen: aistudio.google.com/apikey",
  apiKeyStep2: "2. „Create API key“ klicken und Schlüssel kopieren",
  apiKeyStep3: "3. Hier einfügen und auf „Speichern“ klicken",
  apiKeySavedSecure: "Sicher im Windows Credential Manager gespeichert.",
  developerLabel: "Entwickler: Milan Belic · MIT-Lizenz",
  historyBtn: "Historie",
  close: "Schließen",

  exifTitle: "Bildinformationen & EXIF",
  exifFile: "Datei",
  exifFormat: "Format",
  exifDimensions: "Abmessungen",
  exifSize: "Dateigröße",
  exifNone: "Keine zusätzlichen EXIF-Metadaten in dieser Datei gefunden.",

  aboutTitle: "Über NanoView · Versionshistorie",
  aboutSubtitle: "Schlanker Foto-Viewer & Editor mit optionaler KI",
  aboutDeveloper: "Entwickler: Milan Belic · Lizenz: MIT",
  privacyTitle: "Datenschutz:",
  privacyText:
    "Es werden keine Daten gesammelt und kein Tracking durchgeführt. Fotos verlassen deinen PC ausschließlich dann, wenn du aktiv eine KI-Aktion im Tab „Reparieren“ startest.",
};

const EN: Strings = {
  openTooltip: "Open image(s) (Ctrl+O)",
  edit: "Edit",
  editTooltip: "Toggle edit sidebar (Ctrl+E)",
  rotate90Tooltip: "Rotate 90°",
  undoTooltip: "Undo (Ctrl+Z)",
  redoTooltip: "Redo (Ctrl+Y)",
  resetAllTooltip: "Reset all",
  compareTooltip: "Hold to compare original",
  printTooltip: "Print (Ctrl+P)",
  save: "Save",
  saveTooltip: "Save changes (Ctrl+S)",
  export: "Export",
  exportTooltip: "Export / Save as (Ctrl+Shift+S)",
  settingsTooltip: "Settings & Language",
  aboutTooltip: "About NanoView & Changelog",
  closeTabTooltip: "Close tab (Ctrl+W)",
  addTabTooltip: "Open another image in a new tab (Ctrl+O)",

  emptyTitle: "Open, paste, or drop a photo here",
  emptyBodyBefore:
    "JPG, PNG, WebP, TIFF, BMP, GIF & ICO. Multiple images open in tabs; paste screenshots anytime with ",
  emptyBodyAfter: ".",
  chooseImage: "Choose Image",

  ready: "Ready",
  prevImageTooltip: "Previous image (←)",
  nextImageTooltip: "Next image (→)",
  aiWorking: "Nano Banana is working…",
  exifTooltip: "Image info & EXIF",
  zoomResetTooltip: "Reset zoom to fit (Ctrl+0)",
  zoomOutTooltip: "Zoom out (Ctrl+-)",
  zoomInTooltip: "Zoom in (Ctrl++)",
  fullscreenTooltip: "Fullscreen (F11)",
  historyTooltip: "View version history",

  tabCrop: "Crop",
  tabEnhance: "Adjust",
  tabRepair: "Repair",
  tabStyle: "Style",

  straighten: "Straighten",
  resetDoubleClickTitle: "Double-click to reset",
  rotateAndFlip: "Rotate & Flip",
  rotateLeftTooltip: "Rotate 90° left",
  rotateRightTooltip: "Rotate 90° right",
  flipHTooltip: "Flip horizontal",
  flipVTooltip: "Flip vertical",
  aspectRatio: "Aspect ratio",
  ratioFree: "Free",
  ratioOriginal: "Original",
  ratioSquare: "Square",
  applyCrop: "Apply Crop",
  resetCropFrame: "Reset frame to full image",
  cropHint: "Drag corners or edges directly on the image. Double-click “Straighten” to reset to 0°.",

  exposure: "Exposure",
  brightness: "Brightness",
  contrast: "Contrast",
  saturation: "Saturation",
  warmth: "Warmth",
  clarity: "Clarity / Sharpness",
  resetAdjustments: "Reset adjustments",
  enhanceHint: "Tip: Double-click any slider or label to reset it to 0.",

  quickActions: "Quick Actions",
  presetRemoveBg: "Remove background",
  presetRemoveObjects: "Remove distractions",
  presetEnhanceQuality: "Enhance quality",
  presetDaylight: "Optimize daylight",
  customPrompt: "Custom prompt",
  promptPlaceholder: "e.g. Remove the car in the background and make the sky brighter…",
  applyWithAi: "Apply with AI",
  aiProcessingBtn: "Processing…",
  model: "Model",
  resolution: "Resolution",
  sizeAuto: "Auto",
  size1K: "1K (Fast)",
  size2K: "2K (High)",
  size4K: "4K (Ultra)",
  modelStandard: "Nano Banana 2.1 (Standard)",
  modelLite: "Nano Banana 2 Lite (Fast)",
  modelPro: "Nano Banana Pro (Premium)",
  aiPrivacyHint: "Your image is only sent to the Gemini API when you click an AI action (store: false).",
  promptEmptyError: "Please enter a short instruction or choose a quick action.",

  localFiltersTitle: "Local filters (instant & offline)",
  filterOriginal: "Original",
  filterBw: "Black & White",
  filterVivid: "Vivid",
  filterWarm: "Warm",
  filterCool: "Cool",
  filterVintage: "Vintage",
  filterHighContrast: "High Contrast",

  loadingImage: "Loading image…",
  tabActivated: (n) => `Switched to tab: ${n}`,
  imageLoadFailed: (n) => `Could not load image: ${n}`,
  imageRenderFailed: "Could not display image.",
  copiedToClipboard: "Image copied to clipboard (Ctrl+C).",
  copyFailed: (e) => `Copy failed: ${e}`,
  noClipboardImage: "No image found in clipboard.",
  openingPrint: "Opening print dialog…",
  croppedToast: (w, h) => `Cropped to ${w} × ${h} px (Ctrl+Z to undo).`,
  resetDone: "All changes reset.",
  savedToast: (n) => `Saved: ${n}`,
  saveFailed: (e) => `Save failed: ${e}`,
  aiAppliedToast: "AI edit applied (Ctrl+Z to undo).",
  aiFailedToast: "AI edit failed.",
  exportedToast: (p) => `Exported: ${p}`,
  apiKeySavedToast: "Gemini API key saved.",
  skippedNotImage: (n) => `Skipped (not an image): ${n}`,

  exportTitle: "Export & Save As",
  fileFormat: "File format",
  webpLosslessHint: "WebP is currently saved losslessly.",
  quality: "Quality",
  resolutionOptional: "Resolution (optional resize)",
  keepRatio: "Keep aspect ratio",
  widthPx: "Width (px)",
  heightPx: "Height (px)",
  invalidDimError: "Please enter valid pixel values between 1 and 16,384.",
  exportOriginalSafeHint: "The original file stays untouched – a new copy is always saved.",
  cancel: "Cancel",
  exporting: "Exporting…",
  saveAs: "Save as…",
  defaultEditedSuffix: "_edited",

  settingsTitle: "Settings · NanoView",
  languageLabel: "Language / Sprache",
  apiKeyLabel: "Gemini API Key (optional, AI tab only)",
  apiKeyOfflineBold: "Offline viewer & local editing require no API key.",
  apiKeyOfflineRest:
    " Your key is stored encrypted in the Windows Credential Manager and is only used when you actively trigger an AI action in the Repair tab.",
  apiKeyStepsTitle: "Get a key in 3 steps (optional):",
  apiKeyStep1: "1. Open Google AI Studio: aistudio.google.com/apikey",
  apiKeyStep2: "2. Click “Create API key” and copy the key",
  apiKeyStep3: "3. Paste it here and click “Save”",
  apiKeySavedSecure: "Saved securely in Windows Credential Manager.",
  developerLabel: "Developer: Milan Belic · MIT License",
  historyBtn: "Changelog",
  close: "Close",

  exifTitle: "Image Info & EXIF",
  exifFile: "File",
  exifFormat: "Format",
  exifDimensions: "Dimensions",
  exifSize: "File size",
  exifNone: "No additional EXIF metadata found in this file.",

  aboutTitle: "About NanoView · Changelog",
  aboutSubtitle: "Lightweight photo viewer & editor with optional AI",
  aboutDeveloper: "Developer: Milan Belic · License: MIT",
  privacyTitle: "Privacy:",
  privacyText:
    "No telemetry, no tracking, no data collection. Your photos only leave your PC when you actively click an AI action in the Repair tab.",
};

export const I18N: Record<Lang, Strings> = { de: DE, en: EN };
