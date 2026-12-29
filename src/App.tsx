import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import {
  Crop,
  Sun,
  Wrench,
  Brush,
  FolderOpen,
  Undo2,
  Redo2,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  Eye,
  Info,
  Settings,
  Download,
  Save,
  Printer,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Check,
  Pencil,
  Plus,
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ASPECT_RATIOS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_CROP,
  NANO_BANANA_MODELS,
  NANO_BANANA_SIZES,
  REPAIR_PRESETS,
  SUPPORTED_IMAGE_EXTS,
  type Adjustments,
  type CropRect,
  type DocumentTab,
  type EditorState,
  type EditorTab,
  type ImagePayload,
  type StylePreset,
} from "./types";
import { ExportModal } from "./components/ExportModal";
import { SettingsModal } from "./components/SettingsModal";
import { ExifModal } from "./components/ExifModal";
import { AboutModal, APP_VERSION } from "./components/AboutModal";
import { detectInitialLang, I18N, saveLang, type Lang } from "./i18n";
import appIcon from "./assets/app-icon.png";

const STYLE_PRESETS: { id: StylePreset; label: string; filter: string }[] = [
  { id: "none", label: "Original", filter: "" },
  { id: "bw", label: "Schwarzweiß", filter: "grayscale(100%) contrast(108%)" },
  { id: "vivid", label: "Lebendig", filter: "saturate(135%) contrast(108%)" },
  { id: "warm", label: "Warm", filter: "sepia(22%) saturate(112%)" },
  { id: "cool", label: "Kalt", filter: "hue-rotate(-10deg) saturate(92%) brightness(102%)" },
  { id: "vintage", label: "Vintage", filter: "sepia(38%) contrast(92%) brightness(104%)" },
  { id: "high-contrast", label: "Kontrastreich", filter: "contrast(138%) saturate(105%)" },
];

const DEFAULT_CROP_RECT: CropRect = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 };
const MAX_HISTORY_STEPS = 12;

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSupportedFile(file: File): boolean {
  if (file.type && file.type.startsWith("image/")) return true;
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  return SUPPORTED_IMAGE_EXTS.includes(ext);
}

function buildCssFilter(adj: Adjustments, style: StylePreset): string {
  const parts: string[] = [];
  const brightness = 1 + (adj.brightness + adj.exposure * 0.7) / 100;
  const contrast = 1 + (adj.contrast + adj.clarity * 0.35) / 100;
  const saturation = 1 + adj.saturation / 100;

  parts.push(`brightness(${Math.max(0.1, brightness).toFixed(3)})`);
  parts.push(`contrast(${Math.max(0.1, contrast).toFixed(3)})`);
  parts.push(`saturate(${Math.max(0, saturation).toFixed(3)})`);

  if (adj.warmth > 0) {
    parts.push(`sepia(${(adj.warmth * 0.45).toFixed(1)}%)`);
  } else if (adj.warmth < 0) {
    parts.push(`hue-rotate(${(adj.warmth * 0.25).toFixed(1)}deg)`);
  }

  const preset = STYLE_PRESETS.find((p) => p.id === style);
  if (preset && preset.filter) {
    parts.push(preset.filter);
  }

  return parts.join(" ");
}

function renderToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  state: EditorState,
  showOriginal: boolean
): { outW: number; outH: number } {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH) return { outW: 0, outH: 0 };

  if (showOriginal) {
    canvas.width = srcW;
    canvas.height = srcH;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "none";
    ctx.clearRect(0, 0, srcW, srcH);
    ctx.drawImage(img, 0, 0);
    return { outW: srcW, outH: srcH };
  }

  const { rotation, straighten, flipH, flipV } = state.crop;
  const swap = rotation % 180 !== 0;
  const rotW = swap ? srcH : srcW;
  const rotH = swap ? srcW : srcH;

  const rad = (Math.abs(straighten) * Math.PI) / 180;
  const straightScale =
    straighten === 0
      ? 1
      : Math.max(
          (rotW * Math.cos(rad) + rotH * Math.sin(rad)) / rotW,
          (rotW * Math.sin(rad) + rotH * Math.cos(rad)) / rotH
        );

  canvas.width = rotW;
  canvas.height = rotH;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.clearRect(0, 0, rotW, rotH);
  ctx.filter = buildCssFilter(state.adjustments, state.stylePreset);
  ctx.translate(rotW / 2, rotH / 2);
  ctx.scale((flipH ? -1 : 1) * straightScale, (flipV ? -1 : 1) * straightScale);
  ctx.rotate(((rotation + straighten) * Math.PI) / 180);
  ctx.drawImage(img, -srcW / 2, -srcH / 2);
  ctx.restore();

  return { outW: rotW, outH: rotH };
}

function makeTabId(): string {
  return `tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [tabs, setTabs] = useState<DocumentTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>(() => detectInitialLang());
  const t = I18N[lang];

  const handleChangeLang = useCallback((next: Lang) => {
    setLang(next);
    saveLang(next);
  }, []);

  const [isEditing, setIsEditing] = useState(false);
  const [editToolTab, setEditToolTab] = useState<EditorTab>("crop");

  const [showOriginal, setShowOriginal] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [renderedSize, setRenderedSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 800, h: 600 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>("");

  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const [aiModel, setAiModel] = useState(NANO_BANANA_MODELS[0].id);
  const [aiSize, setAiSize] = useState("auto");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  const [showExport, setShowExport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showExif, setShowExif] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [printDataUrl, setPrintDataUrl] = useState<string>("");

  const tabsRef = useRef<DocumentTab[]>([]);
  tabsRef.current = tabs;
  const openQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const toastTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);
  const loadedUrlRef = useRef<string>("");
  const cropContainerRef = useRef<HTMLDivElement | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const cropDragRef = useRef<{
    mode: "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e";
    startX: number;
    startY: number;
    startRect: CropRect;
    boxW: number;
    boxH: number;
  } | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  const imageInfo = activeTab?.imageInfo || null;
  const editor = activeTab?.editor || null;
  const folderImages = activeTab?.folderImages || [];
  const currentIndex = activeTab?.currentIndex ?? -1;
  const zoom = activeTab?.zoom ?? 1;
  const cropRect = activeTab?.cropRect ?? DEFAULT_CROP_RECT;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg("");
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [activeTabId]);

  useEffect(() => {
    if (zoom <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, [zoom]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({
        w: Math.max(120, el.clientWidth - 40),
        h: Math.max(120, el.clientHeight - 40),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isEditing, tabs.length]);

  const updateActiveTab = useCallback(
    (updater: (tab: DocumentTab) => DocumentTab) => {
      if (!activeTabId) return;
      setTabs((prev) => prev.map((t) => (t.id === activeTabId ? updater(t) : t)));
    },
    [activeTabId]
  );

  const pushHistory = useCallback(
    (next: EditorState) => {
      updateActiveTab((t) => ({
        ...t,
        history: [...t.history.slice(-(MAX_HISTORY_STEPS - 1)), t.editor],
        future: [],
        editor: next,
      }));
    },
    [updateActiveTab]
  );

  const captureUndoSnapshot = useCallback(() => {
    if (!activeTabId) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              history: [...t.history.slice(-(MAX_HISTORY_STEPS - 1)), t.editor],
              future: [],
            }
          : t
      )
    );
  }, [activeTabId]);

  const openPathInTab = useCallback(
    async (path: string, replaceCurrent = false): Promise<boolean> => {
      try {
        if (!replaceCurrent) {
          const existing = tabsRef.current.find(
            (t) => t.imageInfo.path.toLowerCase() === path.toLowerCase()
          );
          if (existing) {
            setActiveTabId(existing.id);
            showToast(`Tab aktiviert: ${existing.imageInfo.fileName}`);
            return true;
          }
        }

        showToast("Lade Bild…");
        const info = await invoke<ImagePayload>("read_image_info", { path });
        let siblings: string[] = [];
        try {
          siblings = await invoke<string[]>("list_folder_images", { path });
        } catch {
          siblings = [];
        }
        const idx = siblings.findIndex((p) => p.toLowerCase() === path.toLowerCase());

        const newTab: DocumentTab = {
          id: replaceCurrent && activeTabId ? activeTabId : makeTabId(),
          imageInfo: info,
          editor: {
            imageDataUrl: info.dataUrl,
            crop: { ...DEFAULT_CROP },
            adjustments: { ...DEFAULT_ADJUSTMENTS },
            stylePreset: "none",
          },
          history: [],
          future: [],
          folderImages: siblings,
          currentIndex: idx,
          zoom: 1,
          cropRect: { ...DEFAULT_CROP_RECT },
        };

        if (replaceCurrent && activeTabId) {
          const nextTabs = tabsRef.current.map((t) => (t.id === activeTabId ? newTab : t));
          tabsRef.current = nextTabs;
          setTabs(nextTabs);
          setActiveTabId(newTab.id);
        } else {
          const dup = tabsRef.current.find(
            (t) => t.imageInfo.path.toLowerCase() === path.toLowerCase()
          );
          if (dup) {
            setActiveTabId(dup.id);
            showToast(`Tab aktiviert: ${dup.imageInfo.fileName}`);
            return true;
          }
          const nextTabs = [...tabsRef.current, newTab];
          tabsRef.current = nextTabs;
          setTabs(nextTabs);
          setActiveTabId(newTab.id);
        }
        setAiError("");
        showToast(`${info.fileName} (${info.width}×${info.height} px)`);
        return true;
      } catch (err) {
        showToast(`Fehler: ${String(err)}`);
        return false;
      }
    },
    [activeTabId, showToast]
  );

  const openDataUrlInNewTab = useCallback(
    (name: string, dataUrl: string, sizeBytes: number) => {
      const img = new Image();
      img.onload = () => {
        const ext = (name.split(".").pop() || "PNG").toUpperCase();
        const newTab: DocumentTab = {
          id: makeTabId(),
          imageInfo: {
            path: name,
            fileName: name,
            dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            fileSizeBytes: sizeBytes,
            format: ext,
            exif: [],
          },
          editor: {
            imageDataUrl: dataUrl,
            crop: { ...DEFAULT_CROP },
            adjustments: { ...DEFAULT_ADJUSTMENTS },
            stylePreset: "none",
          },
          history: [],
          future: [],
          folderImages: [],
          currentIndex: -1,
          zoom: 1,
          cropRect: { ...DEFAULT_CROP_RECT },
        };
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(newTab.id);
        showToast(`${name} (${img.naturalWidth}×${img.naturalHeight} px)`);
      };
      img.onerror = () => {
        showToast(`Bild konnte nicht geladen werden: ${name}`);
      };
      img.src = dataUrl;
    },
    [showToast]
  );

  const closeTab = useCallback(
    (id: string) => {
      imgCacheRef.current.forEach((_val, key) => {
        if (key.startsWith(`${id}:`)) {
          imgCacheRef.current.delete(key);
        }
      });
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === id);
        if (idx === -1) return prev;
        const next = prev.filter((t) => t.id !== id);
        tabsRef.current = next;
        if (activeTabId === id) {
          const fallback = next[Math.min(idx, next.length - 1)] || null;
          setActiveTabId(fallback ? fallback.id : null);
          if (!fallback) setRenderedSize({ w: 0, h: 0 });
        }
        return next;
      });
    },
    [activeTabId]
  );

  useEffect(() => {
    invoke<string | null>("get_startup_image_path")
      .then((startupPath) => {
        if (startupPath) {
          openPathInTab(startupPath, false);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openPathRef = useRef(openPathInTab);
  openPathRef.current = openPathInTab;

  useEffect(() => {
    const enqueuePaths = (paths: string[]) => {
      for (const incoming of paths) {
        if (!incoming) continue;
        openQueueRef.current = openQueueRef.current
          .then(() => openPathRef.current(incoming, false))
          .catch(() => {});
      }
    };

    const flushPending = () => {
      invoke<string[]>("drain_pending_files")
        .then((pending) => {
          if (Array.isArray(pending) && pending.length > 0) {
            enqueuePaths(pending);
          }
        })
        .catch(() => {});
    };

    const unlistenPromise = listen<string>("open-file-tab", () => {
      // Drain über PendingFiles verhindert doppeltes Öffnen bei Event + Focus
      flushPending();
    });

    window.addEventListener("focus", flushPending);
    flushPending();

    return () => {
      window.removeEventListener("focus", flushPending);
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    const clearPrint = () => setPrintDataUrl("");
    window.addEventListener("afterprint", clearPrint);
    return () => window.removeEventListener("afterprint", clearPrint);
  }, []);

  useEffect(() => {
    if (!activeTabId || !editor || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const targetUrl = editor.imageDataUrl;
    const cacheKey = `${activeTabId}:${targetUrl.length}:${targetUrl.slice(0, 64)}:${targetUrl.slice(-64)}`;
    let cancelled = false;

    const draw = (img: HTMLImageElement) => {
      if (cancelled || !canvasRef.current) return;
      const { outW, outH } = renderToCanvas(canvasRef.current, img, editor, showOriginal);
      setRenderedSize({ w: outW, h: outH });
    };

    const cached = imgCacheRef.current.get(cacheKey);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      imgElementRef.current = cached;
      loadedUrlRef.current = targetUrl;
      draw(cached);
      return;
    }

    // Sofort leeren, damit nie Pixel des vorherigen Tabs stehen bleiben
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      // Cache auf max. 8 Bilder begrenzen (geringer RAM-Verbrauch)
      if (imgCacheRef.current.size >= 8) {
        const firstKey = imgCacheRef.current.keys().next().value;
        if (firstKey) imgCacheRef.current.delete(firstKey);
      }
      imgCacheRef.current.set(cacheKey, img);
      imgElementRef.current = img;
      loadedUrlRef.current = targetUrl;
      draw(img);
    };
    img.onerror = () => {
      if (cancelled) return;
      setRenderedSize({ w: 0, h: 0 });
      showToast("Bild konnte nicht angezeigt werden.");
    };
    img.src = targetUrl;

    return () => {
      cancelled = true;
    };
  }, [activeTabId, editor, showOriginal, showToast]);

  const handleOpenDialog = async () => {
    const selected = await open({
      multiple: true,
      filters: [{ name: "Bilder", extensions: SUPPORTED_IMAGE_EXTS }],
    });
    if (typeof selected === "string") {
      await openPathInTab(selected, false);
    } else if (Array.isArray(selected)) {
      const seen = new Set(tabsRef.current.map((t) => t.imageInfo.path.toLowerCase()));
      for (const p of selected) {
        const key = p.toLowerCase();
        if (seen.has(key)) {
          await openPathInTab(p, false);
          continue;
        }
        seen.add(key);
        await openPathInTab(p, false);
      }
    }
  };

  const navigateFolder = useCallback(
    async (delta: number) => {
      if (!activeTab || activeTab.folderImages.length <= 1 || activeTab.currentIndex < 0) return;
      const nextIdx =
        (activeTab.currentIndex + delta + activeTab.folderImages.length) %
        activeTab.folderImages.length;
      await openPathInTab(activeTab.folderImages[nextIdx], true);
    },
    [activeTab, openPathInTab]
  );

  const handleUndo = () => {
    if (!activeTab || activeTab.history.length === 0) return;
    updateActiveTab((t) => {
      const prev = t.history[t.history.length - 1];
      return {
        ...t,
        history: t.history.slice(0, -1),
        future: [t.editor, ...t.future],
        editor: prev,
      };
    });
  };

  const handleRedo = () => {
    if (!activeTab || activeTab.future.length === 0) return;
    updateActiveTab((t) => {
      const next = t.future[0];
      return {
        ...t,
        future: t.future.slice(1),
        history: [...t.history, t.editor],
        editor: next,
      };
    });
  };

  const getRenderedDataUrl = (): string => {
    if (!canvasRef.current) return editor?.imageDataUrl || "";
    return canvasRef.current.toDataURL("image/png");
  };

  const handleCopyImage = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current!.toBlob(resolve, "image/png")
      );
      if (!blob) throw new Error("Bild konnte nicht kopiert werden.");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      showToast("Bild in Zwischenablage kopiert (Strg+C).");
    } catch (err) {
      showToast(`Kopieren fehlgeschlagen: ${String(err)}`);
    }
  };

  const handlePasteFromClipboard = useCallback(
    async (e?: ClipboardEvent) => {
      try {
        if (e?.clipboardData?.items) {
          for (const item of e.clipboardData.items) {
            if (item.type.startsWith("image/")) {
              const file = item.getAsFile();
              if (!file) continue;
              const reader = new FileReader();
              reader.onload = () => {
                openDataUrlInNewTab(
                  `Zwischenablage_${new Date().toLocaleTimeString("de-AT").replace(/:/g, "-")}.png`,
                  reader.result as string,
                  file.size
                );
              };
              reader.readAsDataURL(file);
              return;
            }
          }
        } else if (navigator.clipboard?.read) {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const imgType = item.types.find((t) => t.startsWith("image/"));
            if (imgType) {
              const blob = await item.getType(imgType);
              const reader = new FileReader();
              reader.onload = () => {
                openDataUrlInNewTab(
                  `Zwischenablage_${new Date().toLocaleTimeString("de-AT").replace(/:/g, "-")}.png`,
                  reader.result as string,
                  blob.size
                );
              };
              reader.readAsDataURL(blob);
              return;
            }
          }
        }
      } catch {
        showToast("Kein Bild in der Zwischenablage gefunden.");
      }
    },
    [openDataUrlInNewTab, showToast]
  );

  const handleSaveDirect = async () => {
    if (!activeTab || !editor || !canvasRef.current) return;
    const rawPath = activeTab.imageInfo.path;
    const isRealDiskFile = rawPath.includes("\\") || rawPath.includes("/");
    if (!isRealDiskFile) {
      setShowExport(true);
      return;
    }

    const ext = (rawPath.split(".").pop() || "png").toLowerCase();
    const saveFormat = ["jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp"].includes(ext)
      ? ext === "jpeg"
        ? "jpg"
        : ext === "tif"
          ? "tiff"
          : ext
      : "";

    if (!saveFormat) {
      setShowExport(true);
      return;
    }

    try {
      const dataUrl = getRenderedDataUrl();
      await invoke<string>("export_image", {
        req: {
          dataUrl,
          targetPath: rawPath,
          format: saveFormat,
          quality: 92,
          resizeWidth: null,
          resizeHeight: null,
        },
      });
      const updatedWidth = canvasRef.current.width || activeTab.imageInfo.width;
      const updatedHeight = canvasRef.current.height || activeTab.imageInfo.height;
      updateActiveTab((t) => ({
        ...t,
        imageInfo: {
          ...t.imageInfo,
          width: updatedWidth,
          height: updatedHeight,
        },
      }));
      showToast(`Gespeichert: ${activeTab.imageInfo.fileName}`);
    } catch (err) {
      showToast(`Speichern fehlgeschlagen: ${String(err)}`);
    }
  };

  const handlePrint = async () => {
    if (!editor) return;
    const dataUrl = getRenderedDataUrl();
    if (!dataUrl) return;
    setPrintDataUrl(dataUrl);
    showToast("Öffne Druckdialog…");
    const img = new Image();
    img.src = dataUrl;
    await img.decode().catch(() => {});
    requestAnimationFrame(() => window.print());
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const setZoom = useCallback(
    (nextZoom: number) => {
      updateActiveTab((t) => ({
        ...t,
        zoom: Math.min(4, Math.max(0.2, Number(nextZoom.toFixed(2)))),
      }));
    },
    [updateActiveTab]
  );

  const shortcutsRef = useRef<{
    onKeyDown: (e: KeyboardEvent) => void;
    onPaste: (e: ClipboardEvent) => void;
  }>({
    onKeyDown: () => {},
    onPaste: () => {},
  });

  shortcutsRef.current = {
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowExport(false);
        setShowSettings(false);
        setShowExif(false);
        setShowAbout(false);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        navigateFolder(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navigateFolder(1);
      } else if (e.key === "F11") {
        e.preventDefault();
        toggleFullscreen();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "0") {
        e.preventDefault();
        if (editor) {
          setZoom(1);
          setPan({ x: 0, y: 0 });
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "+" || e.key === "=")) {
        e.preventDefault();
        if (editor) setZoom(zoom + 0.2);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "-") {
        e.preventDefault();
        if (editor) setZoom(zoom - 0.2);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editor) setShowExport(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editor) handleSaveDirect();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        if (editor) handlePrint();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleOpenDialog();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (activeTabId) closeTab(activeTabId);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        if (editor && !window.getSelection()?.toString()) {
          e.preventDefault();
          handleCopyImage();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
        e.preventDefault();
        if (editor) setIsEditing((v) => !v);
      }
    },
    onPaste: (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      handlePasteFromClipboard(e);
    },
  };

  useEffect(() => {
    const keyListener = (e: KeyboardEvent) => shortcutsRef.current.onKeyDown(e);
    const pasteListener = (e: ClipboardEvent) => shortcutsRef.current.onPaste(e);
    window.addEventListener("keydown", keyListener);
    window.addEventListener("paste", pasteListener);
    return () => {
      window.removeEventListener("keydown", keyListener);
      window.removeEventListener("paste", pasteListener);
    };
  }, []);

  const updateCrop = (patch: Partial<EditorState["crop"]>) => {
    if (!editor) return;
    pushHistory({ ...editor, crop: { ...editor.crop, ...patch } });
  };

  const fitCropRectToRatio = useCallback(
    (ratioId: string, curW: number, curH: number) => {
      if (curW <= 0 || curH <= 0) return;
      const arObj = ASPECT_RATIOS.find((a) => a.id === ratioId);
      if (!arObj || arObj.ratio === null) {
        updateActiveTab((t) => ({ ...t, cropRect: { ...DEFAULT_CROP_RECT } }));
        return;
      }
      const targetRatio = arObj.ratio === -1 ? curW / curH : arObj.ratio;
      const imgRatio = curW / curH;
      let w = 0.9;
      let h = 0.9;
      if (imgRatio > targetRatio) {
        w = Math.min(0.95, (h * targetRatio) / imgRatio);
      } else {
        h = Math.min(0.95, (w * imgRatio) / targetRatio);
      }
      updateActiveTab((t) => ({
        ...t,
        cropRect: { x: (1 - w) / 2, y: (1 - h) / 2, w, h },
      }));
    },
    [updateActiveTab]
  );

  const handleSelectAspectRatio = (ratioId: string) => {
    if (!editor) return;
    updateCrop({ aspectRatio: ratioId });
    fitCropRectToRatio(ratioId, renderedSize.w, renderedSize.h);
  };

  const startCropDrag = (
    e: React.PointerEvent,
    mode: "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e"
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const container = cropContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    cropDragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...cropRect },
      boxW: rect.width,
      boxH: rect.height,
    };
  };

  const moveCropDrag = (e: React.PointerEvent) => {
    const drag = cropDragRef.current;
    if (!drag) return;
    e.preventDefault();
    const dx = (e.clientX - drag.startX) / drag.boxW;
    const dy = (e.clientY - drag.startY) / drag.boxH;
    const s = drag.startRect;
    const minSize = 0.05;

    let nx = s.x;
    let ny = s.y;
    let nw = s.w;
    let nh = s.h;

    if (drag.mode === "move") {
      nx = Math.max(0, Math.min(1 - s.w, s.x + dx));
      ny = Math.max(0, Math.min(1 - s.h, s.y + dy));
    } else {
      if (drag.mode.includes("w")) {
        const right = s.x + s.w;
        nx = Math.max(0, Math.min(right - minSize, s.x + dx));
        nw = right - nx;
      }
      if (drag.mode.includes("e")) {
        nw = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
      }
      if (drag.mode.includes("n")) {
        const bottom = s.y + s.h;
        ny = Math.max(0, Math.min(bottom - minSize, s.y + dy));
        nh = bottom - ny;
      }
      if (drag.mode.includes("s")) {
        nh = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
      }

      const arObj = editor ? ASPECT_RATIOS.find((a) => a.id === editor.crop.aspectRatio) : null;
      if (arObj && arObj.ratio !== null && renderedSize.w > 0 && renderedSize.h > 0) {
        const targetRatio = arObj.ratio === -1 ? renderedSize.w / renderedSize.h : arObj.ratio;
        const imgRatio = renderedSize.w / renderedSize.h;
        const normRatio = targetRatio / imgRatio;
        if (drag.mode === "n" || drag.mode === "s") {
          nw = Math.min(1, nh * normRatio);
          if (nx + nw > 1) {
            nw = 1 - nx;
            nh = nw / normRatio;
          }
        } else {
          nh = Math.min(1, nw / normRatio);
          if (ny + nh > 1) {
            nh = 1 - ny;
            nw = nh * normRatio;
          }
        }
        if (drag.mode.includes("w")) nx = s.x + s.w - nw;
        if (drag.mode.includes("n")) ny = s.y + s.h - nh;
        nx = Math.max(0, nx);
        ny = Math.max(0, ny);
      }
    }

    updateActiveTab((t) => ({ ...t, cropRect: { x: nx, y: ny, w: nw, h: nh } }));
  };

  const endCropDrag = () => {
    cropDragRef.current = null;
  };

  const startPan = (e: React.PointerEvent) => {
    if (e.button !== 0 || zoom <= 1 || !editor) return;
    if ((e.target as HTMLElement).closest(".crop-overlay-container, .nav-arrow")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    setIsPanning(true);
  };

  const movePan = (e: React.PointerEvent) => {
    const drag = panDragRef.current;
    if (!drag) return;
    setPan({
      x: drag.origX + (e.clientX - drag.startX),
      y: drag.origY + (e.clientY - drag.startY),
    });
  };

  const endPan = () => {
    panDragRef.current = null;
    setIsPanning(false);
  };

  const applyCrop = () => {
    if (!editor || !canvasRef.current) return;
    const srcCanvas = canvasRef.current;
    const sx = Math.max(0, Math.round(cropRect.x * srcCanvas.width));
    const sy = Math.max(0, Math.round(cropRect.y * srcCanvas.height));
    const sw = Math.max(1, Math.min(srcCanvas.width - sx, Math.round(cropRect.w * srcCanvas.width)));
    const sh = Math.max(1, Math.min(srcCanvas.height - sy, Math.round(cropRect.h * srcCanvas.height)));

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext("2d")!;
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    const croppedUrl = out.toDataURL("image/png");

    pushHistory({
      imageDataUrl: croppedUrl,
      crop: { ...DEFAULT_CROP },
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      stylePreset: "none",
    });
    updateActiveTab((t) => ({ ...t, cropRect: { x: 0, y: 0, w: 1, h: 1 } }));
    showToast(`Zugeschnitten auf ${sw} × ${sh} px (Strg+Z zum Rückgängigmachen).`);
  };

  const updateAdjustment = (key: keyof Adjustments, val: number) => {
    if (!editor) return;
    updateActiveTab((t) => ({
      ...t,
      editor: {
        ...t.editor,
        adjustments: { ...t.editor.adjustments, [key]: val },
      },
    }));
  };

  const resetAdjustment = (key: keyof Adjustments) => {
    if (!editor || editor.adjustments[key] === 0) return;
    pushHistory({
      ...editor,
      adjustments: { ...editor.adjustments, [key]: 0 },
    });
  };

  const resetAll = () => {
    if (!editor || !imageInfo) return;
    pushHistory({
      imageDataUrl: imageInfo.dataUrl,
      crop: { ...DEFAULT_CROP },
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      stylePreset: "none",
    });
    updateActiveTab((t) => ({ ...t, cropRect: { ...DEFAULT_CROP_RECT }, zoom: 1 }));
    setPan({ x: 0, y: 0 });
    showToast("Alle Änderungen zurückgesetzt.");
  };

  const runAiEdit = async (promptText?: string) => {
    if (!editor || !activeTabId) return;
    const finalPrompt = (promptText ?? aiPrompt).trim();
    if (!finalPrompt) {
      setAiError("Bitte gib eine kurze Anweisung ein oder wähle eine Schnell-Aktion.");
      return;
    }

    const targetTabId = activeTabId;
    const currentPng = getRenderedDataUrl();

    setAiError("");
    setAiBusy(true);
    showToast("Nano Banana bearbeitet das Bild…");
    try {
      const resultDataUrl = await invoke<string>("gemini_edit_image", {
        req: {
          model: aiModel,
          prompt: finalPrompt,
          dataUrl: currentPng,
          imageSize: aiSize === "auto" ? null : aiSize,
        },
      });
      setTabs((prev) =>
        prev.map((t) =>
          t.id === targetTabId
            ? {
                ...t,
                history: [...t.history.slice(-(MAX_HISTORY_STEPS - 1)), t.editor],
                future: [],
                editor: {
                  imageDataUrl: resultDataUrl,
                  crop: { ...DEFAULT_CROP },
                  adjustments: { ...DEFAULT_ADJUSTMENTS },
                  stylePreset: "none",
                },
              }
            : t
        )
      );
      showToast("KI-Bearbeitung angewendet (Undo mit Strg+Z möglich).");
    } catch (err) {
      setAiError(String(err));
      showToast("KI-Bearbeitung fehlgeschlagen.");
    } finally {
      setAiBusy(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files || []);
    for (const file of files) {
      if (!isSupportedFile(file)) {
        showToast(`Übersprungen (kein Bild): ${file.name}`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        openDataUrlInNewTab(file.name, reader.result as string, file.size);
      };
      reader.readAsDataURL(file);
    }
  };

  let dispW = 0;
  let dispH = 0;
  if (renderedSize.w > 0 && renderedSize.h > 0) {
    const scale = Math.min(1, stageSize.w / renderedSize.w, stageSize.h / renderedSize.h);
    dispW = Math.max(1, Math.round(renderedSize.w * scale));
    dispH = Math.max(1, Math.round(renderedSize.h * scale));
  }

  const modelLabel = (id: string) =>
    id === "gemini-nano-banana-2.1"
      ? t.modelStandard
      : id === "gemini-3.1-flash-lite-image"
        ? t.modelLite
        : t.modelPro;

  const sizeLabel = (id: string) =>
    id === "auto"
      ? t.sizeAuto
      : id === "1K"
        ? t.size1K
        : id === "2K"
          ? t.size2K
          : t.size4K;

  const ratioLabel = (id: string, fallback: string) =>
    id === "free"
      ? t.ratioFree
      : id === "original"
        ? t.ratioOriginal
        : id === "1:1"
          ? t.ratioSquare
          : fallback;

  const presetLabel = (idx: number, fallback: string) =>
    idx === 0
      ? t.presetRemoveBg
      : idx === 1
        ? t.presetRemoveObjects
        : idx === 2
          ? t.presetEnhanceQuality
          : idx === 3
            ? t.presetDaylight
            : fallback;

  const filterLabel = (id: StylePreset) => {
    switch (id) {
      case "none": return t.filterOriginal;
      case "bw": return t.filterBw;
      case "vivid": return t.filterVivid;
      case "warm": return t.filterWarm;
      case "cool": return t.filterCool;
      case "vintage": return t.filterVintage;
      case "high-contrast": return t.filterHighContrast;
    }
  };

  return (
    <>
      <div className="app-shell">
        <header className="toolbar">
          <div className="toolbar-group">
            <button
              className="toolbar-brand-btn"
              onClick={() => setShowAbout(true)}
              title={`${t.aboutTooltip} (v${APP_VERSION})`}
            >
              <img src={appIcon} alt="" />
              <span>NanoView</span>
            </button>

            <span className="toolbar-sep" />

            <button className="btn btn-icon" onClick={handleOpenDialog} title={t.openTooltip}>
              <FolderOpen size={15} />
            </button>

            {editor && (
              <>
                <button
                  className={`btn ${isEditing ? "btn-active" : "btn-outline"}`}
                  onClick={() => setIsEditing((v) => !v)}
                  title={t.editTooltip}
                >
                  <Pencil size={13} />
                  {t.edit}
                </button>
                <button
                  className="btn btn-icon"
                  onClick={() => updateCrop({ rotation: (editor.crop.rotation + 90) % 360 })}
                  title={t.rotate90Tooltip}
                >
                  <RotateCw size={15} />
                </button>
              </>
            )}

            {isEditing && editor && (
              <>
                <span className="toolbar-sep" />
                <button
                  className="btn btn-icon"
                  disabled={!activeTab || activeTab.history.length === 0}
                  onClick={handleUndo}
                  title={t.undoTooltip}
                >
                  <Undo2 size={15} />
                </button>
                <button
                  className="btn btn-icon"
                  disabled={!activeTab || activeTab.future.length === 0}
                  onClick={handleRedo}
                  title={t.redoTooltip}
                >
                  <Redo2 size={15} />
                </button>
                <button className="btn btn-icon" onClick={resetAll} title={t.resetAllTooltip}>
                  <RefreshCw size={14} />
                </button>
              </>
            )}
          </div>

          <div className="toolbar-group">
            {imageInfo && (
              <span className="file-badge">
                {folderImages.length > 1 && currentIndex >= 0
                  ? `[${currentIndex + 1}/${folderImages.length}] `
                  : ""}
                {imageInfo.fileName}
              </span>
            )}
          </div>

          <div className="toolbar-group">
            {editor && (
              <>
                {isEditing && (
                  <button
                    className={`btn btn-icon ${showOriginal ? "btn-active" : ""}`}
                    onPointerDown={() => setShowOriginal(true)}
                    onPointerUp={() => setShowOriginal(false)}
                    onPointerCancel={() => setShowOriginal(false)}
                    onPointerLeave={() => setShowOriginal(false)}
                    onBlur={() => setShowOriginal(false)}
                    title={t.compareTooltip}
                  >
                    <Eye size={15} />
                  </button>
                )}
                <button className="btn btn-icon" onClick={handlePrint} title={t.printTooltip}>
                  <Printer size={15} />
                </button>
                <button
                  className="btn btn-outline"
                  onClick={handleSaveDirect}
                  title={t.saveTooltip}
                >
                  <Save size={14} />
                  {t.save}
                </button>
                <button
                  className="btn btn-accent"
                  onClick={() => setShowExport(true)}
                  title={t.exportTooltip}
                >
                  <Download size={14} />
                  {t.export}
                </button>
              </>
            )}
            <button
              className="btn btn-icon"
              onClick={() => setShowSettings(true)}
              title={t.settingsTooltip}
            >
              <Settings size={15} />
            </button>
          </div>
        </header>

        {tabs.length > 1 && (
          <div className="doc-tab-bar">
            {tabs.map((t) => (
              <div
                key={t.id}
                className={`doc-tab ${t.id === activeTabId ? "active" : ""}`}
                onClick={() => setActiveTabId(t.id)}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    closeTab(t.id);
                  }
                }}
                title={t.imageInfo.path}
              >
                <span className="doc-tab-name">{t.imageInfo.fileName}</span>
                <button
                  className="doc-tab-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(t.id);
                  }}
                  title="Tab schließen (Strg+W)"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            <button
              className="doc-tab-add"
              onClick={handleOpenDialog}
              title="Weiteres Bild in neuem Tab öffnen (Strg+O)"
            >
              <Plus size={14} />
            </button>
          </div>
        )}

        <div className="workspace">
          <main
            ref={stageRef}
            className={`canvas-stage ${dragOver ? "drag-over" : ""} ${
              zoom > 1 && editor ? (isPanning ? "panning" : "pannable") : ""
            }`}
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={endPan}
            onPointerCancel={endPan}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onWheel={(e) => {
              if (!editor || !activeTab) return;
              const delta = e.deltaY < 0 ? 0.1 : -0.1;
              setZoom(activeTab.zoom + delta);
            }}
          >
            {!editor ? (
              <div className="empty-state">
                <FolderOpen size={44} color="#5e9fe0" />
                <h2>{t.emptyTitle}</h2>
                <p>
                  {t.emptyBodyBefore}
                  <strong>{lang === "de" ? "Strg+V" : "Ctrl+V"}</strong>
                  {t.emptyBodyAfter}
                </p>
                <button className="btn btn-accent" onClick={handleOpenDialog}>
                  {t.chooseImage}
                </button>
              </div>
            ) : (
              <>
                <div
                  className="canvas-wrapper"
                  style={{
                    width: dispW ? `${dispW}px` : undefined,
                    height: dispH ? `${dispH}px` : undefined,
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  }}
                >
                  <canvas
                    key={activeTabId || "empty"}
                    ref={canvasRef}
                    style={{
                      width: dispW ? `${dispW}px` : undefined,
                      height: dispH ? `${dispH}px` : undefined,
                    }}
                  />
                  {isEditing && editToolTab === "crop" && !showOriginal && dispW > 0 && (
                    <div
                      ref={cropContainerRef}
                      className="crop-overlay-container"
                      onPointerMove={moveCropDrag}
                      onPointerUp={endCropDrag}
                      onPointerCancel={endCropDrag}
                    >
                      <div
                        className="crop-box"
                        style={{
                          left: `${cropRect.x * 100}%`,
                          top: `${cropRect.y * 100}%`,
                          width: `${cropRect.w * 100}%`,
                          height: `${cropRect.h * 100}%`,
                        }}
                        onPointerDown={(e) => startCropDrag(e, "move")}
                      >
                        <div className="crop-grid-v1" />
                        <div className="crop-grid-v2" />
                        <div className="crop-grid-h1" />
                        <div className="crop-grid-h2" />
                        <div className="crop-handle nw" onPointerDown={(e) => startCropDrag(e, "nw")} />
                        <div className="crop-handle ne" onPointerDown={(e) => startCropDrag(e, "ne")} />
                        <div className="crop-handle sw" onPointerDown={(e) => startCropDrag(e, "sw")} />
                        <div className="crop-handle se" onPointerDown={(e) => startCropDrag(e, "se")} />
                        <div className="crop-handle n" onPointerDown={(e) => startCropDrag(e, "n")} />
                        <div className="crop-handle s" onPointerDown={(e) => startCropDrag(e, "s")} />
                        <div className="crop-handle w" onPointerDown={(e) => startCropDrag(e, "w")} />
                        <div className="crop-handle e" onPointerDown={(e) => startCropDrag(e, "e")} />
                        {renderedSize.w > 0 && (
                          <div className="crop-size-pill">
                            {Math.round(cropRect.w * renderedSize.w)} × {Math.round(cropRect.h * renderedSize.h)} px
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {folderImages.length > 1 && (
                  <>
                    <button
                      className="nav-arrow prev"
                      onClick={() => navigateFolder(-1)}
                      title="Vorheriges Bild (←)"
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      className="nav-arrow next"
                      onClick={() => navigateFolder(1)}
                      title="Nächstes Bild (→)"
                    >
                      <ChevronRight size={22} />
                    </button>
                  </>
                )}

                {aiBusy && (
                  <div className="ai-busy-overlay">
                    <div className="spinner" />
                    <div style={{ fontSize: 13 }}>Nano Banana arbeitet…</div>
                  </div>
                )}
              </>
            )}

            {toastMsg && !aiBusy && <div className="toast-pill">{toastMsg}</div>}
          </main>

          {isEditing && editor && (
            <aside className="sidebar">
              <div className="tab-bar">
                <button
                  className={`tab-btn ${editToolTab === "crop" ? "active" : ""}`}
                  onClick={() => setEditToolTab("crop")}
                >
                  <Crop size={17} />
                  <span>{t.tabCrop}</span>
                </button>
                <button
                  className={`tab-btn ${editToolTab === "enhance" ? "active" : ""}`}
                  onClick={() => setEditToolTab("enhance")}
                >
                  <Sun size={17} />
                  <span>{t.tabEnhance}</span>
                </button>
                <button
                  className={`tab-btn ${editToolTab === "repair" ? "active" : ""}`}
                  onClick={() => setEditToolTab("repair")}
                >
                  <Wrench size={17} />
                  <span>{t.tabRepair}</span>
                </button>
                <button
                  className={`tab-btn ${editToolTab === "stylize" ? "active" : ""}`}
                  onClick={() => setEditToolTab("stylize")}
                >
                  <Brush size={17} />
                  <span>{t.tabStyle}</span>
                </button>
              </div>

              <div className="sidebar-content">
                {editToolTab === "crop" && (
                  <>
                    <div>
                      <div className="section-header">
                        <span
                          className="section-label-reset"
                          title={t.resetDoubleClickTitle}
                          onDoubleClick={() => updateCrop({ straighten: 0 })}
                        >
                          {t.straighten}
                        </span>
                        <span className="section-value">{editor.crop.straighten}°</span>
                      </div>
                      <input
                        className="range-bipolar"
                        type="range"
                        min={-45}
                        max={45}
                        step={0.5}
                        value={editor.crop.straighten}
                        onPointerDown={captureUndoSnapshot}
                        onDoubleClick={() => updateCrop({ straighten: 0 })}
                        onChange={(e) =>
                          updateActiveTab((t) => ({
                            ...t,
                            editor: {
                              ...t.editor,
                              crop: { ...t.editor.crop, straighten: Number(e.target.value) },
                            },
                          }))
                        }
                      />
                    </div>

                    <div>
                      <div className="section-header">
                        <span>{t.rotateAndFlip}</span>
                      </div>
                      <div className="rotate-row">
                        <button
                          className="icon-tile"
                          title={t.rotateLeftTooltip}
                          onClick={() =>
                            updateCrop({ rotation: (editor.crop.rotation + 270) % 360 })
                          }
                        >
                          <RotateCcw size={18} />
                        </button>
                        <button
                          className="icon-tile"
                          title={t.rotateRightTooltip}
                          onClick={() =>
                            updateCrop({ rotation: (editor.crop.rotation + 90) % 360 })
                          }
                        >
                          <RotateCw size={18} />
                        </button>
                        <button
                          className={`icon-tile ${editor.crop.flipH ? "active" : ""}`}
                          title={t.flipHTooltip}
                          onClick={() => updateCrop({ flipH: !editor.crop.flipH })}
                        >
                          <FlipHorizontal2 size={18} />
                        </button>
                        <button
                          className={`icon-tile ${editor.crop.flipV ? "active" : ""}`}
                          title={t.flipVTooltip}
                          onClick={() => updateCrop({ flipV: !editor.crop.flipV })}
                        >
                          <FlipVertical2 size={18} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="section-header">
                        <span>{t.aspectRatio}</span>
                      </div>
                      <div className="aspect-grid">
                        {ASPECT_RATIOS.map((ar) => (
                          <button
                            key={ar.id}
                            className={`aspect-tile ${
                              editor.crop.aspectRatio === ar.id ? "active" : ""
                            }`}
                            onClick={() => handleSelectAspectRatio(ar.id)}
                          >
                            <div
                              className="aspect-box"
                              style={{ width: ar.iconW, height: ar.iconH }}
                            />
                            <span>{ratioLabel(ar.id, ar.label)}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="crop-actions">
                      <button
                        className="btn btn-accent"
                        style={{ width: "100%" }}
                        onClick={applyCrop}
                      >
                        <Check size={15} />
                        {t.applyCrop}
                      </button>
                      <button
                        className="btn btn-outline"
                        style={{ width: "100%" }}
                        onClick={() =>
                          updateActiveTab((tabItem) => ({
                            ...tabItem,
                            cropRect: { x: 0, y: 0, w: 1, h: 1 },
                          }))
                        }
                      >
                        {t.resetCropFrame}
                      </button>
                    </div>
                    <p className="hint-text">{t.cropHint}</p>
                  </>
                )}

                {editToolTab === "enhance" && (
                  <>
                    {(
                      [
                        { key: "exposure", label: t.exposure, min: -100, max: 100 },
                        { key: "brightness", label: t.brightness, min: -100, max: 100 },
                        { key: "contrast", label: t.contrast, min: -100, max: 100 },
                        { key: "saturation", label: t.saturation, min: -100, max: 100 },
                        { key: "warmth", label: t.warmth, min: -100, max: 100 },
                        { key: "clarity", label: t.clarity, min: 0, max: 100 },
                      ] as const
                    ).map((item) => (
                      <div className="slider-row" key={item.key}>
                        <div className="section-header">
                          <span
                            className="section-label-reset"
                            title={t.resetDoubleClickTitle}
                            onDoubleClick={() => resetAdjustment(item.key)}
                          >
                            {item.label}
                          </span>
                          <span className="section-value">
                            {editor.adjustments[item.key]}
                          </span>
                        </div>
                        <input
                          className={item.min < 0 ? "range-bipolar" : undefined}
                          type="range"
                          min={item.min}
                          max={item.max}
                          value={editor.adjustments[item.key]}
                          onPointerDown={captureUndoSnapshot}
                          onDoubleClick={() => resetAdjustment(item.key)}
                          onChange={(e) =>
                            updateAdjustment(item.key, Number(e.target.value))
                          }
                        />
                      </div>
                    ))}
                    <button
                      className="btn btn-outline"
                      onClick={() =>
                        pushHistory({ ...editor, adjustments: { ...DEFAULT_ADJUSTMENTS } })
                      }
                    >
                      {t.resetAdjustments}
                    </button>
                    <p className="hint-text">{t.enhanceHint}</p>
                  </>
                )}

                {editToolTab === "repair" && (
                  <>
                    <div>
                      <div className="section-header">
                        <span>{t.quickActions}</span>
                      </div>
                      <div className="preset-grid">
                        {REPAIR_PRESETS.map((p, idx) => (
                          <button
                            key={p.label}
                            className="preset-btn"
                            disabled={aiBusy}
                            onClick={() => {
                              setAiPrompt(p.prompt);
                              runAiEdit(p.prompt);
                            }}
                          >
                            {presetLabel(idx, p.label)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="section-header">
                        <span>{t.customPrompt}</span>
                      </div>
                      <textarea
                        className="textarea"
                        placeholder={t.promptPlaceholder}
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                      />
                      <button
                        className="btn btn-accent"
                        style={{ width: "100%", marginTop: 8 }}
                        disabled={aiBusy}
                        onClick={() => runAiEdit()}
                      >
                        <Sparkles size={14} />
                        {aiBusy ? t.aiProcessingBtn : t.applyWithAi}
                      </button>
                    </div>

                    {aiError && <div className="error-banner">{aiError}</div>}

                    <div className="form-row">
                      <div>
                        <div className="hint-text" style={{ marginBottom: 4 }}>{t.model}</div>
                        <select
                          className="select"
                          value={aiModel}
                          onChange={(e) => setAiModel(e.target.value)}
                        >
                          {NANO_BANANA_MODELS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {modelLabel(m.id)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <div className="hint-text" style={{ marginBottom: 4 }}>{t.resolution}</div>
                        <select
                          className="select"
                          value={aiSize}
                          onChange={(e) => setAiSize(e.target.value)}
                        >
                          {NANO_BANANA_SIZES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {sizeLabel(s.id)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <p className="hint-text">{t.aiPrivacyHint}</p>
                  </>
                )}

                {editToolTab === "stylize" && (
                  <>
                    <div className="section-header">
                      <span>{t.localFiltersTitle}</span>
                    </div>
                    <div className="style-grid">
                      {STYLE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          className={`style-card ${
                            editor.stylePreset === preset.id ? "active" : ""
                          }`}
                          onClick={() => pushHistory({ ...editor, stylePreset: preset.id })}
                        >
                          <img
                            className="style-thumb"
                            src={editor.imageDataUrl}
                            alt=""
                            style={{ filter: preset.filter || "none" }}
                          />
                          <span className="style-label">{filterLabel(preset.id)}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </aside>
          )}
        </div>

        <footer className="status-bar">
          <div className="status-group">
            {imageInfo ? (
              <div className="status-meta">
                <span>{imageInfo.format}</span>
                <span className="status-dot">·</span>
                <span>
                  {renderedSize.w || imageInfo.width} × {renderedSize.h || imageInfo.height} px
                </span>
                {imageInfo.fileSizeBytes > 0 && (
                  <>
                    <span className="status-dot">·</span>
                    <span>{formatBytes(imageInfo.fileSizeBytes)}</span>
                  </>
                )}
              </div>
            ) : (
              <span>Bereit</span>
            )}
          </div>

          <div className="status-group">
            {editor && (
              <>
                <button
                  className="status-btn"
                  onClick={() => setShowExif(true)}
                  title="Bildinfos & EXIF"
                >
                  <Info size={14} />
                </button>
                <span className="status-sep" />
                <button
                  className="zoom-reset-btn"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  title="Auf 100% / Einpassen zurücksetzen (Strg+0)"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  className="status-btn"
                  onClick={() => setZoom(zoom - 0.15)}
                  title="Verkleinern (Strg+-)"
                >
                  <ZoomOut size={14} />
                </button>
                <input
                  className="zoom-slider"
                  type="range"
                  min={0.2}
                  max={4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                />
                <button
                  className="status-btn"
                  onClick={() => setZoom(zoom + 0.15)}
                  title="Vergrößern (Strg++)"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  className="status-btn"
                  onClick={toggleFullscreen}
                  title="Vollbild (F11)"
                >
                  {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
                <span className="status-sep" />
              </>
            )}
            <button
              className="version-pill"
              onClick={() => setShowAbout(true)}
              title="Versionshistorie anzeigen"
            >
              v{APP_VERSION}
            </button>
          </div>
        </footer>

        {showExport && imageInfo && editor && (
          <ExportModal
            t={t}
            fileName={imageInfo.fileName}
            currentWidth={renderedSize.w || imageInfo.width}
            currentHeight={renderedSize.h || imageInfo.height}
            getRenderedDataUrl={getRenderedDataUrl}
            onClose={() => setShowExport(false)}
            onExported={(path) => showToast(t.exportedToast(path))}
          />
        )}

        {showSettings && (
          <SettingsModal
            t={t}
            lang={lang}
            onChangeLang={handleChangeLang}
            onClose={() => setShowSettings(false)}
            onSaved={() => showToast(t.apiKeySavedToast)}
            onOpenAbout={() => setShowAbout(true)}
          />
        )}

        {showExif && imageInfo && (
          <ExifModal t={t} image={imageInfo} onClose={() => setShowExif(false)} />
        )}
        {showAbout && <AboutModal t={t} lang={lang} onClose={() => setShowAbout(false)} />}
      </div>

      {printDataUrl && (
        <div className="print-stage">
          <img src={printDataUrl} alt={imageInfo?.fileName || "Druckvorschau"} />
        </div>
      )}
    </>
  );
}
