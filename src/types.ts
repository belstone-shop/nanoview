export interface ExifEntry {
  label: string;
  value: string;
}

export interface ImagePayload {
  path: string;
  fileName: string;
  dataUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  format: string;
  exif: ExifEntry[];
}

export type EditorTab = "crop" | "enhance" | "repair" | "stylize";

export interface Adjustments {
  brightness: number; // -100..100
  contrast: number;   // -100..100
  saturation: number; // -100..100
  warmth: number;     // -100..100
  clarity: number;    // 0..100 (local sharpness/contrast hint)
  exposure: number;   // -100..100
}

export interface CropState {
  straighten: number; // -45..45 degrees
  rotation: number;   // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  aspectRatio: string; // "free", "original", "1:1", "16:9", etc.
}

export type StylePreset =
  | "none"
  | "bw"
  | "vivid"
  | "warm"
  | "cool"
  | "vintage"
  | "high-contrast";

export interface EditorState {
  imageDataUrl: string; // current base image (can be replaced by AI edit)
  crop: CropState;
  adjustments: Adjustments;
  stylePreset: StylePreset;
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  clarity: 0,
  exposure: 0,
};

export const DEFAULT_CROP: CropState = {
  straighten: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  aspectRatio: "free",
};

export const SUPPORTED_IMAGE_EXTS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "tif",
  "tiff",
  "bmp",
  "gif",
  "ico",
];

export const ASPECT_RATIOS: { id: string; label: string; ratio: number | null; iconW: number; iconH: number }[] = [
  { id: "free", label: "Frei", ratio: null, iconW: 16, iconH: 16 },
  { id: "original", label: "Original", ratio: -1, iconW: 16, iconH: 14 },
  { id: "1:1", label: "Quadrat", ratio: 1, iconW: 14, iconH: 14 },
  { id: "9:16", label: "9 : 16", ratio: 9 / 16, iconW: 10, iconH: 16 },
  { id: "16:9", label: "16 : 9", ratio: 16 / 9, iconW: 18, iconH: 10 },
  { id: "4:5", label: "4 : 5", ratio: 4 / 5, iconW: 12, iconH: 15 },
  { id: "5:4", label: "5 : 4", ratio: 5 / 4, iconW: 15, iconH: 12 },
  { id: "3:4", label: "3 : 4", ratio: 3 / 4, iconW: 12, iconH: 16 },
  { id: "4:3", label: "4 : 3", ratio: 4 / 3, iconW: 16, iconH: 12 },
  { id: "2:3", label: "2 : 3", ratio: 2 / 3, iconW: 11, iconH: 16 },
  { id: "3:2", label: "3 : 2", ratio: 3 / 2, iconW: 16, iconH: 11 },
  { id: "5:7", label: "5 : 7", ratio: 5 / 7, iconW: 11, iconH: 15 },
  { id: "7:5", label: "7 : 5", ratio: 7 / 5, iconW: 15, iconH: 11 },
  { id: "1:2", label: "1 : 2", ratio: 1 / 2, iconW: 9, iconH: 16 },
  { id: "2:1", label: "2 : 1", ratio: 2 / 1, iconW: 18, iconH: 9 },
];

export const NANO_BANANA_MODELS = [
  { id: "gemini-nano-banana-2.1", label: "Nano Banana 2.1 (Standard)" },
  { id: "gemini-3.1-flash-lite-image", label: "Nano Banana 2 Lite (Schnell)" },
  { id: "gemini-3-pro-image", label: "Nano Banana Pro (Premium)" },
];

export const NANO_BANANA_SIZES = [
  { id: "auto", label: "Auto" },
  { id: "1K", label: "1K (Schnell)" },
  { id: "2K", label: "2K (Hoch)" },
  { id: "4K", label: "4K (Ultra)" },
];

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DocumentTab {
  id: string;
  imageInfo: ImagePayload;
  editor: EditorState;
  history: EditorState[];
  future: EditorState[];
  folderImages: string[];
  currentIndex: number;
  zoom: number;
  cropRect: CropRect;
}

export const REPAIR_PRESETS = [
  { label: "Hintergrund entfernen", prompt: "Remove the background completely and replace it with a clean pure white studio background. Keep the main subject sharp and natural." },
  { label: "Störende Objekte weg", prompt: "Clean up this photo by removing distracting background objects, dust, or clutter while preserving the main subject naturally." },
  { label: "Qualität verbessern", prompt: "Enhance the sharpness, lighting, and overall image clarity subtly so the photo looks crisp and professionally photographed without changing the content." },
  { label: "Tageslicht optimieren", prompt: "Improve the lighting and color balance to look like clean natural daylight with balanced shadows and highlights." },
];
