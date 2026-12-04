//! Image de fond de l'application (Paramètres → Apparence → Thème).
//!
//! L'image ou la vidéo choisie est copiée dans le dossier `fonds` de la configuration, puis
//! lue depuis cette copie : déplacer le fichier d'origine ne casse rien. Une vidéo n'est pas
//! lue en entier : l'interface la charge par le protocole `asset:` (voir `appearance_background_path`).

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine as _;
use tauri::{AppHandle, Manager, Runtime};

use crate::error::{AppError, AppResult};

/// Taille maximale d'une image de fond.
const MAX_BYTES: u64 = 20 * 1024 * 1024;

/// Taille maximale d'une vidéo de fond.
const MAX_VIDEO_BYTES: u64 = 200 * 1024 * 1024;

/// Dossier, dans la configuration de l'application, où sont copiées les images.
const FOLDER: &str = "fonds";

/// Extension (en minuscules) et type MIME d'une image ou d'une vidéo acceptée.
fn media_type(extension: &str) -> Option<&'static str> {
    match extension {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        "gif" => Some("image/gif"),
        "bmp" => Some("image/bmp"),
        "mp4" => Some("video/mp4"),
        "webm" => Some("video/webm"),
        _ => None,
    }
}

/// Taille maximale du fichier selon son type : une vidéo pèse plus lourd qu'une image.
fn max_bytes(extension: &str) -> u64 {
    if extension_is_video(extension) {
        MAX_VIDEO_BYTES
    } else {
        MAX_BYTES
    }
}

fn extension_is_video(extension: &str) -> bool {
    matches!(extension, "mp4" | "webm")
}

/// Extension en minuscules d'un chemin, si c'est une image acceptée.
fn extension_of(path: &Path) -> Option<String> {
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    media_type(&extension).map(|_| extension)
}

/// Nom d'une image copiée : `fond-<nombre>.<extension>`. Tout autre nom est refusé,
/// pour que l'interface ne lise que les fichiers de ce dossier.
fn checked_name(name: &str) -> AppResult<&str> {
    let extension = extension_of(Path::new(name));
    let valid = name.starts_with("fond-") && !name.contains(['/', '\\']) && extension.is_some();
    if valid {
        Ok(name)
    } else {
        Err(AppError::InvalidInput("image de fond inconnue".into()))
    }
}

fn folder<R: Runtime>(app: &AppHandle<R>) -> AppResult<PathBuf> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| AppError::Other(format!("dossier de configuration introuvable : {e}")))?;
    Ok(dir.join(FOLDER))
}

/// Copie l'image choisie dans la configuration et renvoie son nom de fichier.
#[tauri::command]
pub fn appearance_background_import<R: Runtime>(
    app: AppHandle<R>,
    path: String,
) -> AppResult<String> {
    let source = PathBuf::from(path);
    let extension = extension_of(&source).ok_or_else(|| {
        AppError::InvalidInput("choisissez une image PNG, JPEG, WebP, GIF ou BMP".into())
    })?;
    if std::fs::metadata(&source)?.len() > max_bytes(&extension) {
        return Err(too_large(&extension));
    }
    let dir = folder(&app)?;
    std::fs::create_dir_all(&dir)?;
    let name = new_name(&dir, &extension);
    std::fs::copy(&source, dir.join(&name))?;
    Ok(name)
}

/// Message d'erreur quand un fichier dépasse la taille permise pour son type.
fn too_large(extension: &str) -> AppError {
    let message = if extension_is_video(extension) {
        "la vidéo dépasse 200 Mo, choisissez-en une plus petite"
    } else {
        "l'image dépasse 20 Mo, choisissez-en une plus petite"
    };
    AppError::InvalidInput(message.into())
}

/// Enregistre une image reçue en `data:` URL (fond d'un préréglage importé) et renvoie son nom.
#[tauri::command]
pub fn appearance_background_store<R: Runtime>(
    app: AppHandle<R>,
    data_url: String,
) -> AppResult<String> {
    let (extension, bytes) = decode_data_url(&data_url)?;
    let dir = folder(&app)?;
    std::fs::create_dir_all(&dir)?;
    let name = new_name(&dir, extension);
    std::fs::write(dir.join(&name), bytes)?;
    Ok(name)
}

/// Décode une image en `data:` URL base64 : extension connue et taille maximale.
fn decode_data_url(data_url: &str) -> AppResult<(&'static str, Vec<u8>)> {
    let invalid = || AppError::InvalidInput("image de fond illisible".into());
    let (header, encoded) = data_url.split_once(',').ok_or_else(invalid)?;
    let mime = header
        .strip_prefix("data:")
        .and_then(|h| h.strip_suffix(";base64"));
    let extension = ["png", "jpg", "webp", "gif", "bmp", "mp4", "webm"]
        .into_iter()
        .find(|extension| media_type(extension) == mime)
        .ok_or_else(invalid)?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(encoded)
        .map_err(|_| invalid())?;
    if bytes.len() as u64 > max_bytes(extension) {
        return Err(too_large(extension));
    }
    Ok((extension, bytes))
}

/// Nom libre dans le dossier des fonds : `fond-<heure>.<extension>`, numéroté s'il existe déjà.
fn new_name(dir: &Path, extension: &str) -> String {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or_default();
    let mut name = format!("fond-{stamp}.{extension}");
    let mut number = 1;
    while dir.join(&name).exists() {
        number += 1;
        name = format!("fond-{stamp}-{number}.{extension}");
    }
    name
}

/// Lit une image de fond copiée et la renvoie en `data:` URL (images et préréglages).
#[tauri::command]
pub fn appearance_background_read<R: Runtime>(
    app: AppHandle<R>,
    name: String,
) -> AppResult<String> {
    let name = checked_name(&name)?;
    let extension = extension_of(Path::new(name)).unwrap_or_default();
    let mime = media_type(&extension).unwrap_or("application/octet-stream");
    let bytes = std::fs::read(folder(&app)?.join(name))?;
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:{mime};base64,{encoded}"))
}

/// Chemin absolu d'une copie de fond, pour l'afficher par le protocole `asset:` (vidéos).
#[tauri::command]
pub fn appearance_background_path<R: Runtime>(
    app: AppHandle<R>,
    name: String,
) -> AppResult<String> {
    let name = checked_name(&name)?;
    let path = folder(&app)?.join(name);
    if !path.is_file() {
        return Err(AppError::InvalidInput(
            "fond introuvable, choisissez-le à nouveau".into(),
        ));
    }
    Ok(path.to_string_lossy().into_owned())
}

/// Supprime une image de fond copiée. Un fichier déjà absent n'est pas une erreur.
#[tauri::command]
pub fn appearance_background_remove<R: Runtime>(app: AppHandle<R>, name: String) -> AppResult<()> {
    let name = checked_name(&name)?;
    match std::fs::remove_file(folder(&app)?.join(name)) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_known_image_extensions() {
        assert_eq!(extension_of(Path::new("photo.JPG")).as_deref(), Some("jpg"));
        assert_eq!(extension_of(Path::new("notes.txt")), None);
        assert_eq!(extension_of(Path::new("sans-extension")), None);
    }

    #[test]
    fn accepts_mp4_and_webm_as_backgrounds() {
        assert_eq!(
            extension_of(Path::new("fond.WEBM")).as_deref(),
            Some("webm")
        );
        assert!(checked_name("fond-3.mp4").is_ok());
        assert_eq!(max_bytes("mp4"), MAX_VIDEO_BYTES);
        assert_eq!(max_bytes("png"), MAX_BYTES);
    }

    #[test]
    fn decodes_only_known_image_data_urls() {
        let (extension, bytes) = decode_data_url("data:image/png;base64,AQID").unwrap();
        assert_eq!((extension, bytes), ("png", vec![1, 2, 3]));
        assert!(decode_data_url("data:text/html;base64,AQID").is_err());
        assert!(decode_data_url("data:image/png,AQID").is_err());
        assert!(decode_data_url("AQID").is_err());
        assert!(decode_data_url("data:image/png;base64,@@").is_err());
    }

    #[test]
    fn refuses_names_outside_the_folder() {
        assert!(checked_name("fond-12.png").is_ok());
        assert!(checked_name("../fond-12.png").is_err());
        assert!(checked_name("fond-1/../../config.json").is_err());
        assert!(checked_name("config.json").is_err());
        assert!(checked_name("fond-12.exe").is_err());
    }
}
