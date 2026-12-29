import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { X, History } from "lucide-react";
import { APP_VERSION } from "./AboutModal";
import type { Lang, Strings } from "../i18n";
import appIcon from "../assets/app-icon.png";

interface SettingsModalProps {
  t: Strings;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  onClose: () => void;
  onSaved: () => void;
  onOpenAbout: () => void;
}

export function SettingsModal({
  t,
  lang,
  onChangeLang,
  onClose,
  onSaved,
  onOpenAbout,
}: SettingsModalProps) {
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    invoke<string>("load_api_key")
      .then((k) => setApiKey(k || ""))
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    try {
      await invoke("save_api_key", { key: apiKey });
      setStatus(t.apiKeySavedSecure);
      onSaved();
      setTimeout(onClose, 350);
    } catch (err) {
      setStatus(String(err));
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: 470 }}>
        <div className="modal-header">
          <span>{t.settingsTitle}</span>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div>
            <div className="section-header">
              <span>{t.languageLabel}</span>
            </div>
            <div className="form-row">
              <button
                className={`btn ${lang === "de" ? "btn-active" : "btn-outline"}`}
                onClick={() => onChangeLang("de")}
              >
                Deutsch
              </button>
              <button
                className={`btn ${lang === "en" ? "btn-active" : "btn-outline"}`}
                onClick={() => onChangeLang("en")}
              >
                English
              </button>
            </div>
          </div>

          <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 14 }}>
            <div className="section-header">
              <span>{t.apiKeyLabel}</span>
            </div>
            <input
              className="input"
              type="password"
              placeholder="AIza..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <p className="hint-text" style={{ marginTop: 8 }}>
              <strong>{t.apiKeyOfflineBold}</strong>
              {t.apiKeyOfflineRest}
            </p>
            <div
              className="hint-text"
              style={{
                marginTop: 8,
                background: "#1c1c1a",
                border: "1px solid var(--border-subtle)",
                borderRadius: 6,
                padding: "8px 10px",
              }}
            >
              <div style={{ fontWeight: 600, color: "var(--text)", marginBottom: 4 }}>
                {t.apiKeyStepsTitle}
              </div>
              <div>{t.apiKeyStep1}</div>
              <div>{t.apiKeyStep2}</div>
              <div>{t.apiKeyStep3}</div>
            </div>
          </div>

          <div
            style={{
              borderTop: "1px solid var(--border-subtle)",
              paddingTop: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <img
                src={appIcon}
                alt="NanoView"
                style={{ width: 34, height: 34, borderRadius: 7, flexShrink: 0 }}
              />
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  NanoView <span style={{ color: "var(--accent)" }}>v{APP_VERSION}</span>
                </div>
                <div className="hint-text">{t.developerLabel}</div>
              </div>
            </div>
            <button
              className="btn btn-outline"
              onClick={() => {
                onClose();
                onOpenAbout();
              }}
            >
              <History size={13} />
              {t.historyBtn}
            </button>
          </div>

          {status && <p className="hint-text" style={{ color: "var(--accent)" }}>{status}</p>}
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            {t.close}
          </button>
          <button className="btn btn-accent" onClick={handleSave}>
            {t.save}
          </button>
        </div>
      </div>
    </div>
  );
}
