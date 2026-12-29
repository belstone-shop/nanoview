use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use tauri::{Emitter, Manager};

const SUPPORTED_EXTS: &[&str] = &["jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp", "gif", "ico"];
const MAX_IMAGE_FILE_BYTES: u64 = 100 * 1024 * 1024; // 100 MB
const MAX_DATA_URL_BYTES: usize = 64 * 1024 * 1024; // 64 MB
const MAX_EXPORT_DIM: u32 = 16_384;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExifEntry {
    label: String,
    value: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImagePayload {
    path: String,
    file_name: String,
    data_url: String,
    width: u32,
    height: u32,
    file_size_bytes: u64,
    format: String,
    exif: Vec<ExifEntry>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    data_url: String,
    target_path: String,
    format: String,
    quality: Option<u8>,
    resize_width: Option<u32>,
    resize_height: Option<u32>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeminiEditRequest {
    model: String,
    prompt: String,
    data_url: String,
    image_size: Option<String>,
}

#[derive(Serialize, Deserialize, Default)]
struct AppConfig {
    gemini_api_key: String,
}

fn http_client() -> Result<&'static reqwest::Client, String> {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    if let Some(c) = CLIENT.get() {
        return Ok(c);
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(180))
        .build()
        .map_err(|e| format!("HTTP-Client-Fehler: {e}"))?;
    let _ = CLIENT.set(client);
    CLIENT
        .get()
        .ok_or_else(|| "HTTP-Client konnte nicht initialisiert werden".to_string())
}

const KEYRING_SERVICE: &str = "NanoView";
const KEYRING_USER: &str = "gemini_api_key";

fn legacy_config_path() -> Option<PathBuf> {
    dirs::config_dir().map(|base| base.join("NanoView").join("config.json"))
}

fn keyring_entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER)
        .map_err(|e| format!("Credential-Manager-Fehler: {e}"))
}

fn read_api_key_secure() -> String {
    if let Ok(entry) = keyring_entry() {
        if let Ok(pw) = entry.get_password() {
            if !pw.trim().is_empty() {
                return pw;
            }
        }
    }
    // Einmalige Migration eines evtl. vorhandenen Klartext-Keys aus config.json
    if let Some(path) = legacy_config_path() {
        if let Ok(raw) = fs::read_to_string(&path) {
            if let Ok(cfg) = serde_json::from_str::<AppConfig>(&raw) {
                let key = cfg.gemini_api_key.trim().to_string();
                if !key.is_empty() {
                    if let Ok(entry) = keyring_entry() {
                        if entry.set_password(&key).is_ok() {
                            let _ = fs::remove_file(&path);
                        }
                    }
                    return key;
                }
            }
        }
    }
    String::new()
}

fn write_api_key_secure(key: &str) -> Result<(), String> {
    let trimmed = key.trim();
    let entry = keyring_entry()?;
    if trimmed.is_empty() {
        let _ = entry.delete_credential();
    } else {
        entry
            .set_password(trimmed)
            .map_err(|e| format!("API-Key konnte nicht sicher gespeichert werden: {e}"))?;
    }
    // Alte Klartext-Datei sicher entfernen, falls vorhanden
    if let Some(path) = legacy_config_path() {
        if path.exists() {
            let _ = fs::remove_file(path);
        }
    }
    Ok(())
}

fn decode_data_url(data_url: &str) -> Result<(String, Vec<u8>), String> {
    let (mime, b64) = if let Some(rest) = data_url.strip_prefix("data:") {
        let (meta, raw_b64) = rest
            .split_once(',')
            .ok_or_else(|| "Ungültige Data-URL".to_string())?;
        let mime = meta.split(';').next().unwrap_or("image/png").to_string();
        (mime, raw_b64.trim())
    } else {
        ("image/png".to_string(), data_url.trim())
    };

    if b64.len() > (MAX_DATA_URL_BYTES / 3) * 4 + 4 {
        return Err("Bilddaten überschreiten das Größenlimit (64 MB).".to_string());
    }

    let bytes = BASE64
        .decode(b64)
        .map_err(|e| format!("Base64-Fehler: {e}"))?;

    if bytes.len() > MAX_DATA_URL_BYTES {
        return Err("Dekodierte Bilddaten überschreiten das Größenlimit (64 MB).".to_string());
    }

    Ok((mime, bytes))
}

fn read_exif_orientation(bytes: &[u8]) -> u32 {
    let mut cursor = Cursor::new(bytes);
    let Ok(reader) = exif::Reader::new().read_from_container(&mut cursor) else {
        return 1;
    };
    reader
        .get_field(exif::Tag::Orientation, exif::In::PRIMARY)
        .and_then(|f| f.value.get_uint(0))
        .unwrap_or(1)
}

fn apply_orientation(img: DynamicImage, orientation: u32) -> DynamicImage {
    match orientation {
        2 => img.fliph(),
        3 => img.rotate180(),
        4 => img.flipv(),
        5 => img.rotate90().fliph(),
        6 => img.rotate90(),
        7 => img.rotate270().fliph(),
        8 => img.rotate270(),
        _ => img,
    }
}

fn read_exif_entries(bytes: &[u8]) -> Vec<ExifEntry> {
    let mut entries = Vec::new();
    let mut cursor = Cursor::new(bytes);
    let Ok(exif_reader) = exif::Reader::new().read_from_container(&mut cursor) else {
        return entries;
    };

    let tags = [
        (exif::Tag::Make, "Kamera-Hersteller"),
        (exif::Tag::Model, "Kameramodell"),
        (exif::Tag::DateTimeOriginal, "Aufnahmedatum"),
        (exif::Tag::ExposureTime, "Belichtungszeit"),
        (exif::Tag::FNumber, "Blende"),
        (exif::Tag::PhotographicSensitivity, "ISO"),
        (exif::Tag::FocalLength, "Brennweite"),
        (exif::Tag::Software, "Software"),
    ];

    for (tag, label) in tags {
        if let Some(field) = exif_reader.get_field(tag, exif::In::PRIMARY) {
            let value = field.display_value().with_unit(&exif_reader).to_string();
            if !value.trim().is_empty() {
                entries.push(ExifEntry {
                    label: label.to_string(),
                    value,
                });
            }
        }
    }
    entries
}

/// Erzeugt eine standardkonforme, schlanke PDF 1.4-Datei mit eingebettetem JPEG-Bild.
/// Große Kamera-Fotos werden automatisch auf eine druckbare A4-Kantenlänge begrenzt.
fn encode_single_page_pdf(img: &DynamicImage, quality: u8) -> Result<Vec<u8>, String> {
    let rgb = img.to_rgb8();
    let (w, h) = (rgb.width(), rgb.height());

    let mut jpeg_bytes = Vec::new();
    let mut encoder = JpegEncoder::new_with_quality(&mut jpeg_bytes, quality.clamp(1, 100));
    encoder
        .encode(rgb.as_raw(), w, h, image::ExtendedColorType::Rgb8)
        .map_err(|e| format!("PDF-JPEG-Fehler: {e}"))?;

    let dpi = 150.0_f64;
    let mut page_w = (w as f64 / dpi) * 72.0;
    let mut page_h = (h as f64 / dpi) * 72.0;
    let max_edge_pt = 842.0_f64;
    let longest = page_w.max(page_h);
    if longest > max_edge_pt {
        let scale = max_edge_pt / longest;
        page_w *= scale;
        page_h *= scale;
    }

    let mut out = Vec::new();
    out.extend_from_slice(b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

    let mut offsets: Vec<usize> = vec![0];

    // 1: Catalog
    offsets.push(out.len());
    out.extend_from_slice(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    // 2: Pages
    offsets.push(out.len());
    out.extend_from_slice(b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

    // 3: Page
    offsets.push(out.len());
    let page_obj = format!(
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 {page_w:.2} {page_h:.2}] /Contents 5 0 R >>\nendobj\n"
    );
    out.extend_from_slice(page_obj.as_bytes());

    // 4: Image XObject (JPEG / DCTDecode)
    offsets.push(out.len());
    let img_header = format!(
        "4 0 obj\n<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {} >>\nstream\n",
        jpeg_bytes.len()
    );
    out.extend_from_slice(img_header.as_bytes());
    out.extend_from_slice(&jpeg_bytes);
    out.extend_from_slice(b"\nendstream\nendobj\n");

    // 5: Content stream
    let content = format!("q\n{page_w:.2} 0 0 {page_h:.2} 0 0 cm\n/Im0 Do\nQ\n");
    offsets.push(out.len());
    let content_obj = format!(
        "5 0 obj\n<< /Length {} >>\nstream\n{content}endstream\nendobj\n",
        content.len()
    );
    out.extend_from_slice(content_obj.as_bytes());

    let xref_pos = out.len();
    let xref_header = format!("xref\n0 {}\n0000000000 65535 f \n", offsets.len());
    out.extend_from_slice(xref_header.as_bytes());
    for off in offsets.iter().skip(1) {
        out.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }

    let trailer = format!(
        "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n",
        offsets.len()
    );
    out.extend_from_slice(trailer.as_bytes());

    Ok(out)
}

#[tauri::command]
async fn list_folder_images(path: String) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = Path::new(&path);
        let dir = if p.is_dir() {
            p
        } else {
            p.parent().ok_or_else(|| "Kein übergeordneter Ordner".to_string())?
        };

        let mut files: Vec<String> = fs::read_dir(dir)
            .map_err(|e| format!("Ordner konnte nicht gelesen werden: {e}"))?
            .filter_map(|e| e.ok())
            .map(|e| e.path())
            .filter(|path| {
                path.is_file()
                    && path
                        .extension()
                        .and_then(|s| s.to_str())
                        .map(|ext| SUPPORTED_EXTS.contains(&ext.to_ascii_lowercase().as_str()))
                        .unwrap_or(false)
            })
            .map(|path| path.to_string_lossy().to_string())
            .collect();

        files.sort_by_key(|a| a.to_ascii_lowercase());
        Ok(files)
    })
    .await
    .map_err(|e| format!("Hintergrund-Task fehlgeschlagen: {e}"))?
}

#[tauri::command]
async fn read_image_info(path: String) -> Result<ImagePayload, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = Path::new(&path);
        let ext = p
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();

        if !SUPPORTED_EXTS.contains(&ext.as_str()) {
            return Err(format!("Nicht unterstütztes Dateiformat: .{ext}"));
        }

        let meta = fs::metadata(p).map_err(|e| format!("Datei nicht gefunden: {e}"))?;
        if meta.len() > MAX_IMAGE_FILE_BYTES {
            return Err("Datei ist zu groß (maximal 100 MB).".to_string());
        }

        let bytes = fs::read(p).map_err(|e| format!("Datei konnte nicht gelesen werden: {e}"))?;
        let file_size_bytes = bytes.len() as u64;
        let file_name = p
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("Unbekannt")
            .to_string();

        let img = image::load_from_memory(&bytes)
            .map_err(|e| format!("Bildformat konnte nicht dekodiert werden: {e}"))?;
        let orientation = read_exif_orientation(&bytes);
        let exif = read_exif_entries(&bytes);

        let (width, height, data_url) = match ext.as_str() {
            "jpg" | "jpeg" => {
                let (w, h) = if matches!(orientation, 5 | 6 | 7 | 8) {
                    (img.height(), img.width())
                } else {
                    (img.width(), img.height())
                };
                (w, h, format!("data:image/jpeg;base64,{}", BASE64.encode(&bytes)))
            }
            "png" => (
                img.width(),
                img.height(),
                format!("data:image/png;base64,{}", BASE64.encode(&bytes)),
            ),
            "webp" => {
                let (w, h) = if matches!(orientation, 5 | 6 | 7 | 8) {
                    (img.height(), img.width())
                } else {
                    (img.width(), img.height())
                };
                (w, h, format!("data:image/webp;base64,{}", BASE64.encode(&bytes)))
            }
            "gif" => (
                img.width(),
                img.height(),
                format!("data:image/gif;base64,{}", BASE64.encode(&bytes)),
            ),
            _ => {
                let oriented = apply_orientation(img, orientation);
                let (w, h) = (oriented.width(), oriented.height());
                let mut buf = Cursor::new(Vec::new());
                oriented
                    .write_to(&mut buf, ImageFormat::Png)
                    .map_err(|e| format!("Vorschau-Kodierung fehlgeschlagen: {e}"))?;
                (w, h, format!("data:image/png;base64,{}", BASE64.encode(buf.into_inner())))
            }
        };

        Ok(ImagePayload {
            path,
            file_name,
            data_url,
            width,
            height,
            file_size_bytes,
            format: ext.to_ascii_uppercase(),
            exif,
        })
    })
    .await
    .map_err(|e| format!("Hintergrund-Task fehlgeschlagen: {e}"))?
}

#[tauri::command]
async fn export_image(req: ExportRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (_mime, raw_bytes) = decode_data_url(&req.data_url)?;
        let mut img = image::load_from_memory(&raw_bytes)
            .map_err(|e| format!("Export-Bild konnte nicht gelesen werden: {e}"))?;

        if let (Some(rw), Some(rh)) = (req.resize_width, req.resize_height) {
            if rw == 0 || rh == 0 || rw > MAX_EXPORT_DIM || rh > MAX_EXPORT_DIM {
                return Err(format!("Ungültige Zielgröße (erlaubt: 1 bis {MAX_EXPORT_DIM} px)."));
            }
            if rw != img.width() || rh != img.height() {
                img = img.resize_exact(rw, rh, FilterType::Lanczos3);
            }
        }

        let fmt = req.format.trim().to_ascii_lowercase();
        let quality = req.quality.unwrap_or(92).clamp(1, 100);
        let target = Path::new(&req.target_path);

        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("Zielordner nicht verfügbar: {e}"))?;
        }

        match fmt.as_str() {
            "png" => {
                img.save_with_format(target, ImageFormat::Png)
                    .map_err(|e| format!("PNG-Export fehlgeschlagen: {e}"))?;
            }
            "jpg" | "jpeg" => {
                let rgb = img.to_rgb8();
                let mut out = Vec::new();
                let mut enc = JpegEncoder::new_with_quality(&mut out, quality);
                enc.encode(rgb.as_raw(), rgb.width(), rgb.height(), image::ExtendedColorType::Rgb8)
                    .map_err(|e| format!("JPEG-Export fehlgeschlagen: {e}"))?;
                fs::write(target, out).map_err(|e| format!("Speichern fehlgeschlagen: {e}"))?;
            }
            "webp" => {
                img.save_with_format(target, ImageFormat::WebP)
                    .map_err(|e| format!("WebP-Export fehlgeschlagen: {e}"))?;
            }
            "tif" | "tiff" => {
                img.save_with_format(target, ImageFormat::Tiff)
                    .map_err(|e| format!("TIFF-Export fehlgeschlagen: {e}"))?;
            }
            "bmp" => {
                img.save_with_format(target, ImageFormat::Bmp)
                    .map_err(|e| format!("BMP-Export fehlgeschlagen: {e}"))?;
            }
            "pdf" => {
                let pdf_bytes = encode_single_page_pdf(&img, quality)?;
                fs::write(target, pdf_bytes)
                    .map_err(|e| format!("PDF-Speichern fehlgeschlagen: {e}"))?;
            }
            other => return Err(format!("Nicht unterstütztes Export-Format: {other}")),
        }

        Ok(req.target_path)
    })
    .await
    .map_err(|e| format!("Hintergrund-Task fehlgeschlagen: {e}"))?
}

#[tauri::command]
fn save_api_key(key: String) -> Result<(), String> {
    write_api_key_secure(&key)
}

#[tauri::command]
fn load_api_key() -> Result<String, String> {
    Ok(read_api_key_secure())
}

#[derive(Default)]
struct PendingFiles(Mutex<Vec<String>>);

fn resolve_supported_image_path(raw: &str, cwd: Option<&str>) -> Option<String> {
    let cleaned = raw.trim().trim_matches('"');
    if cleaned.is_empty() || cleaned.starts_with('-') {
        return None;
    }
    let raw_path = Path::new(cleaned);
    let candidate = if raw_path.is_relative() {
        if let Some(base) = cwd.filter(|c| !c.trim().is_empty()) {
            Path::new(base).join(raw_path)
        } else {
            raw_path.to_path_buf()
        }
    } else {
        raw_path.to_path_buf()
    };

    if candidate.is_file() {
        let is_supported = candidate
            .extension()
            .and_then(|s| s.to_str())
            .map(|ext| SUPPORTED_EXTS.contains(&ext.to_ascii_lowercase().as_str()))
            .unwrap_or(false);
        if is_supported {
            return Some(candidate.to_string_lossy().to_string());
        }
    }
    None
}

#[tauri::command]
fn get_startup_image_path() -> Option<String> {
    for arg in std::env::args().skip(1) {
        if let Some(resolved) = resolve_supported_image_path(&arg, None) {
            return Some(resolved);
        }
    }
    None
}

#[tauri::command]
fn drain_pending_files(state: tauri::State<'_, PendingFiles>) -> Vec<String> {
    let Ok(mut guard) = state.0.lock() else {
        return Vec::new();
    };
    std::mem::take(&mut *guard)
}

fn extract_image_from_block(block: &Value) -> Option<(String, String)> {
    if block.get("type").and_then(|t| t.as_str()) == Some("image") {
        if let Some(data) = block.get("data").and_then(|d| d.as_str()) {
            let mime = block
                .get("mime_type")
                .and_then(|m| m.as_str())
                .unwrap_or("image/png")
                .to_string();
            return Some((mime, data.to_string()));
        }
    }
    None
}

fn find_image_b64_in_value(val: &Value) -> Option<(String, String)> {
    // 1. Convenience-Feld output_image
    if let Some(oi) = val.get("output_image") {
        if let Some(data) = oi.get("data").and_then(|d| d.as_str()) {
            let mime = oi
                .get("mime_type")
                .and_then(|m| m.as_str())
                .unwrap_or("image/png")
                .to_string();
            return Some((mime, data.to_string()));
        }
    }
    // 2. Aktuelles Interactions-Schema: steps -> model_output -> content
    if let Some(steps) = val.get("steps").and_then(|s| s.as_array()) {
        for step in steps.iter().rev() {
            if step.get("type").and_then(|t| t.as_str()) == Some("model_output") {
                if let Some(contents) = step.get("content").and_then(|c| c.as_array()) {
                    for block in contents.iter().rev() {
                        if let Some(found) = extract_image_from_block(block) {
                            return Some(found);
                        }
                    }
                }
            }
        }
    }
    // 3. Fallback: outputs / content
    if let Some(outputs) = val.get("outputs").and_then(|o| o.as_array()) {
        for item in outputs.iter().rev() {
            if let Some(found) = extract_image_from_block(item) {
                return Some(found);
            }
            if let Some(found) = find_image_b64_in_value(item) {
                return Some(found);
            }
        }
    }
    if let Some(contents) = val.get("content").and_then(|c| c.as_array()) {
        for item in contents.iter().rev() {
            if let Some(found) = extract_image_from_block(item) {
                return Some(found);
            }
        }
    }
    None
}

#[tauri::command]
async fn gemini_edit_image(req: GeminiEditRequest) -> Result<String, String> {
    let key = read_api_key_secure();
    if key.trim().is_empty() {
        return Err("Kein Gemini API-Key hinterlegt. Bitte in den Einstellungen eintragen.".to_string());
    }

    let (mime, img_bytes) = decode_data_url(&req.data_url)?;
    let b64 = BASE64.encode(img_bytes);

    let mut body = json!({
        "model": req.model,
        "store": false,
        "input": [
            { "type": "text", "text": req.prompt },
            {
                "type": "image",
                "mime_type": mime,
                "data": b64
            }
        ]
    });

    if let Some(size) = req.image_size.as_deref() {
        let s = size.trim().to_ascii_uppercase();
        if s == "1K" || s == "2K" || s == "4K" {
            body["response_format"] = json!({
                "type": "image",
                "image_size": s
            });
        }
    }

    let client = http_client()?;
    let resp = client
        .post("https://generativelanguage.googleapis.com/v1beta/interactions")
        .header("x-goog-api-key", key.trim())
        .header("Api-Revision", "2026-05-20")
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Verbindungsfehler zur Gemini API: {e}"))?;

    let status = resp.status();
    let text = resp.text().await.map_err(|e| format!("Antwort-Lesefehler: {e}"))?;

    if !status.is_success() {
        return Err(format!("Gemini API-Fehler ({status}): {text}"));
    }

    let json_val: Value =
        serde_json::from_str(&text).map_err(|e| format!("Ungültige JSON-Antwort: {e}"))?;

    if let Some((out_mime, out_b64)) = find_image_b64_in_value(&json_val) {
        return Ok(format!("data:{out_mime};base64,{out_b64}"));
    }

    Err("Die API hat kein Bild zurückgegeben. Bitte prüfe den Prompt oder das gewählte Modell.".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default().manage(PendingFiles::default());

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            for arg in args.into_iter().skip(1) {
                if let Some(resolved) = resolve_supported_image_path(&arg, Some(&cwd)) {
                    if let Some(state) = app.try_state::<PendingFiles>() {
                        if let Ok(mut guard) = state.0.lock() {
                            if !guard.iter().any(|p| p.eq_ignore_ascii_case(&resolved)) {
                                guard.push(resolved.clone());
                            }
                        }
                    }
                    let _ = app.emit("open-file-tab", resolved);
                }
            }
        }));
    }

    builder
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            list_folder_images,
            read_image_info,
            export_image,
            save_api_key,
            load_api_key,
            get_startup_image_path,
            drain_pending_files,
            gemini_edit_image
        ])
        .run(tauri::generate_context!())
        .expect("Fehler beim Starten von NanoView");
}
