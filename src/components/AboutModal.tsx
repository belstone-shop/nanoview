import { X } from "lucide-react";
import type { Lang, Strings } from "../i18n";
import appIcon from "../assets/app-icon.png";

export const APP_VERSION = "1.0.2";

interface ChangelogEntry {
  version: string;
  date: string;
  de: string[];
  en: string[];
}

const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.0.2",
    date: "29.12.2026",
    de: [
      "App-Identifier auf io.github.nanoview.desktop geändert (sauberer Build ohne Tauri-Warnung)",
    ],
    en: [
      "Changed app identifier to io.github.nanoview.desktop (clean build without Tauri warnings)",
    ],
  },
  {
    version: "1.0.1",
    date: "29.12.2026",
    de: [
      "Vollständige Sprachunterstützung für Deutsch & Englisch (automatische Erkennung beim ersten Start + umschaltbar in den Einstellungen)",
    ],
    en: [
      "Full German & English UI localization (auto-detected on first launch, switchable anytime in Settings)",
    ],
  },
  {
    version: "1.0.0",
    date: "29.12.2026",
    de: [
      "Erstes öffentliches Release (MIT-Lizenz, bereit für GitHub)",
      "API-Key sicher im Windows Credential Manager (keyring) mit automatischer Migration aus config.json",
      "3-Schritte-Anleitung für optionalen API-Key & Datenschutzhinweis",
      "Neutraler App-Identifier (com.nanoview.app) und NSIS-Installation im Benutzerkontext",
    ],
    en: [
      "First public release (MIT License, ready for GitHub)",
      "API key stored securely in Windows Credential Manager (keyring) with automatic migration from legacy config.json",
      "3-step optional API key guide & privacy notice",
      "Neutral app identifier (com.nanoview.app) and currentUser NSIS installer",
    ],
  },
  {
    version: "0.2.0 – 0.2.4",
    date: "29.12.2026",
    de: [
      "Viewer-Startansicht, Tab-Leiste, Single-Instance-Queue, neues blaues Blenden-Icon (#5e9fe0), Speichern-Button (Strg+S), Zwischenablage (Strg+C/V) & Design-Feinschliff",
    ],
    en: [
      "Clean viewer default mode, tab bar, single-instance queue, new blue aperture icon (#5e9fe0), Save button (Ctrl+S), clipboard (Ctrl+C/V) & UI polish",
    ],
  },
  {
    version: "0.1.0 – 0.1.4",
    date: "28.12.2026",
    de: [
      "Erstveröffentlichung, Druckfunktion (Strg+P), Dateizuordnungen und interaktiver Zuschnittrahmen",
    ],
    en: [
      "Initial release, print support (Ctrl+P), Windows file associations, and interactive crop frame",
    ],
  },
];

interface AboutModalProps {
  t: Strings;
  lang: Lang;
  onClose: () => void;
}

export function AboutModal({ t, lang, onClose }: AboutModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: 480 }}>
        <div className="modal-header">
          <span>{t.aboutTitle}</span>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <img
              src={appIcon}
              alt="NanoView Icon"
              style={{ width: 52, height: 52, borderRadius: 10, flexShrink: 0 }}
            />
            <div>
              <div style={{ fontSize: 16, fontWeight: 600 }}>NanoView</div>
              <div className="hint-text">
                Version <strong>v{APP_VERSION}</strong> · {t.aboutSubtitle}
              </div>
              <div className="hint-text">{t.aboutDeveloper}</div>
            </div>
          </div>

          <p
            className="hint-text"
            style={{
              background: "#1c1c1a",
              border: "1px solid var(--border-subtle)",
              borderRadius: 6,
              padding: "8px 10px",
            }}
          >
            <strong>{t.privacyTitle}</strong> {t.privacyText}
          </p>

          <div className="changelog-list">
            {CHANGELOG.map((entry) => (
              <div className="changelog-entry" key={entry.version}>
                <div className="changelog-head">
                  <span className="changelog-ver">v{entry.version}</span>
                  <span className="hint-text">{entry.date}</span>
                </div>
                <ul>
                  {(lang === "de" ? entry.de : entry.en).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-accent" onClick={onClose}>
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
