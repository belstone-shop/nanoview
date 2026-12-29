import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { X } from "lucide-react";
import type { Strings } from "../i18n";

interface ExportModalProps {
  t: Strings;
  fileName: string;
  currentWidth: number;
  currentHeight: number;
  getRenderedDataUrl: () => string;
  onClose: () => void;
  onExported: (path: string) => void;
}

const FORMATS = [
  { id: "jpg", label: "JPEG (.jpg)", ext: "jpg" },
  { id: "png", label: "PNG (.png)", ext: "png" },
  { id: "webp", label: "WebP (.webp)", ext: "webp" },
  { id: "tiff", label: "TIFF (.tiff)", ext: "tiff" },
  { id: "bmp", label: "BMP (.bmp)", ext: "bmp" },
  { id: "pdf", label: "PDF (.pdf)", ext: "pdf" },
];

export function ExportModal({
  t,
  fileName,
  currentWidth,
  currentHeight,
  getRenderedDataUrl,
  onClose,
  onExported,
}: ExportModalProps) {
  const [format, setFormat] = useState("jpg");
  const [quality, setQuality] = useState(92);
  const [widthInput, setWidthInput] = useState(String(currentWidth));
  const [heightInput, setHeightInput] = useState(String(currentHeight));
  const [keepRatio, setKeepRatio] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ratio = currentWidth > 0 && currentHeight > 0 ? currentWidth / currentHeight : 1;

  const handleWidthChange = (raw: string) => {
    setWidthInput(raw);
    const val = Number(raw);
    if (keepRatio && Number.isFinite(val) && val > 0) {
      setHeightInput(String(Math.max(1, Math.round(val / ratio))));
    }
  };

  const handleHeightChange = (raw: string) => {
    setHeightInput(raw);
    const val = Number(raw);
    if (keepRatio && Number.isFinite(val) && val > 0) {
      setWidthInput(String(Math.max(1, Math.round(val * ratio))));
    }
  };

  const handleExport = async () => {
    setError("");
    const parsedW = widthInput.trim() === "" ? null : Math.round(Number(widthInput));
    const parsedH = heightInput.trim() === "" ? null : Math.round(Number(heightInput));

    if (
      (parsedW !== null && (!Number.isFinite(parsedW) || parsedW < 1 || parsedW > 16384)) ||
      (parsedH !== null && (!Number.isFinite(parsedH) || parsedH < 1 || parsedH > 16384))
    ) {
      setError(t.invalidDimError);
      return;
    }

    const baseName = fileName.replace(/\.[^.]+$/, "");
    const targetPath = await save({
      defaultPath: `${baseName}${t.defaultEditedSuffix}.${format}`,
      filters: [{ name: format.toUpperCase(), extensions: [format] }],
    });
    if (!targetPath) return;

    setBusy(true);
    try {
      const dataUrl = getRenderedDataUrl();
      await invoke<string>("export_image", {
        req: {
          dataUrl,
          targetPath,
          format,
          quality,
          resizeWidth: parsedW,
          resizeHeight: parsedH,
        },
      });
      onExported(targetPath);
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t.exportTitle}</span>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          {error && <div className="error-banner">{error}</div>}
          <div>
            <div className="section-header">
              <span>{t.fileFormat}</span>
            </div>
            <select
              className="select"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            {format === "webp" && (
              <p className="hint-text" style={{ marginTop: 6 }}>
                {t.webpLosslessHint}
              </p>
            )}
          </div>

          {(format === "jpg" || format === "pdf") && (
            <div className="slider-row">
              <div className="section-header">
                <span>{t.quality}</span>
                <span className="section-value">{quality}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </div>
          )}

          <div>
            <div className="section-header">
              <span>{t.resolutionOptional}</span>
              <label
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  display: "flex",
                  gap: 5,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={keepRatio}
                  onChange={(e) => setKeepRatio(e.target.checked)}
                />
                {t.keepRatio}
              </label>
            </div>
            <div className="form-row">
              <div>
                <div className="hint-text" style={{ marginBottom: 4 }}>
                  {t.widthPx}
                </div>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={16384}
                  value={widthInput}
                  onChange={(e) => handleWidthChange(e.target.value)}
                />
              </div>
              <div>
                <div className="hint-text" style={{ marginBottom: 4 }}>
                  {t.heightPx}
                </div>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={16384}
                  value={heightInput}
                  onChange={(e) => handleHeightChange(e.target.value)}
                />
              </div>
            </div>
          </div>

          <p className="hint-text">{t.exportOriginalSafeHint}</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>
            {t.cancel}
          </button>
          <button className="btn btn-accent" onClick={handleExport} disabled={busy}>
            {busy ? t.exporting : t.saveAs}
          </button>
        </div>
      </div>
    </div>
  );
}
