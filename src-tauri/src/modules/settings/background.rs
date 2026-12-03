//! Image de fond de l'application (Paramètres → Apparence → Thème).
//!
//! L'image choisie est copiée dans le dossier `fonds` de la configuration, puis lue
//! depuis cette copie : déplacer le fichier d'origine ne casse rien.

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine as _;
use tauri::{AppHandle, Manager, Runtime};

use crate::error::{AppError, AppResult};

/// Taille maximale d'une image de fond.
const MAX_BYTES: u64 = 20 * 1024 * 1024;

/// Dossier, dans la configuration de l'application, où sont copiées les images.
const FOLDER: &str = "fonds";

/// Extension (en minuscules) et type MIME d'une image acceptée.
fn image_type(extension: &str) -> Option<&'static str> {
    match extension {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        "gif" => Some("image/gif"),
        "bmp" => Some("image/bmp"),
        _ => None,
    }
}

/// Extension en minuscules d'un chemin, si c'est une image acceptée.
fn extension_of(path: &Path) -> Option<String> {
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    image_type(&extension).map(|_| extension)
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
    if std::fs::metadata(&source)?.len() > MAX_BYTES {
        return Err(AppError::InvalidInput(
            "l'image dépasse 20 Mo, choisissez-en une plus petite".into(),
        ));
    }
    let dir = folder(&app)?;
    std::fs::create_dir_all(&dir)?;
    let name = new_name(&dir, &extension);
    std::fs::copy(&source, dir.join(&name))?;
    Ok(name)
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
    let extension = [
        ("png", "image/png"),
        ("jpg", "image/jpeg"),
        ("webp", "image/webp"),
        ("gif", "image/gif"),
        ("bmp", "image/bmp"),
    ]
    .into_iter()
    .find(|(_, known)| Some(*known) == mime)
    .map(|(extension, _)| extension)
    .ok_or_else(invalid)?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(encoded)
        .map_err(|_| invalid())?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(AppError::InvalidInput(
            "l'image dépasse 20 Mo, choisissez-en une plus petite".into(),
        ));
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

/// Lit une image de fond copiée et la renvoie en `data:` URL.
#[tauri::command]
pub fn appearance_background_read<R: Runtime>(
    app: AppHandle<R>,
    name: String,
) -> AppResult<String> {
    let name = checked_name(&name)?;
    let extension = extension_of(Path::new(name)).unwrap_or_default();
    let mime = image_type(&extension).unwrap_or("application/octet-stream");
    let bytes = std::fs::read(folder(&app)?.join(name))?;
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:{mime};base64,{encoded}"))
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
