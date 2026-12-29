import { X } from "lucide-react";
import type { ImagePayload } from "../types";
import type { Strings } from "../i18n";

interface ExifModalProps {
  t: Strings;
  image: ImagePayload;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExifModal({ t, image, onClose }: ExifModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t.exifTitle}</span>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="exif-table">
            <div className="exif-row">
              <span className="exif-label">{t.exifFile}</span>
              <span className="exif-value">{image.fileName}</span>
            </div>
            <div className="exif-row">
              <span className="exif-label">{t.exifFormat}</span>
              <span className="exif-value">{image.format}</span>
            </div>
            <div className="exif-row">
              <span className="exif-label">{t.exifDimensions}</span>
              <span className="exif-value">
                {image.width} × {image.height} px
              </span>
            </div>
            <div className="exif-row">
              <span className="exif-label">{t.exifSize}</span>
              <span className="exif-value">{formatBytes(image.fileSizeBytes)}</span>
            </div>
            {image.exif.map((entry) => (
              <div className="exif-row" key={entry.label}>
                <span className="exif-label">{entry.label}</span>
                <span className="exif-value">{entry.value}</span>
              </div>
            ))}
          </div>
          {image.exif.length === 0 && <p className="hint-text">{t.exifNone}</p>}
        </div>
        <div className="modal-footer">
          <button className="btn btn-accent" onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
