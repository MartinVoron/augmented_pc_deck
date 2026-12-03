//! Fichiers d'export des préréglages d'apparence (Paramètres → Apparence).
//!
//! Le fichier est un JSON écrit à l'endroit choisi dans le sélecteur de fichiers.

use crate::error::{AppError, AppResult};

/// Taille maximale d'un fichier de préréglage lu : une image de fond (20 Mo) encodée en base64.
const MAX_BYTES: u64 = 40 * 1024 * 1024;

/// Écrit le contenu d'un préréglage exporté à l'emplacement choisi.
#[tauri::command]
pub fn appearance_preset_write(path: String, content: String) -> AppResult<()> {
    std::fs::write(path, content)?;
    Ok(())
}

/// Lit un fichier de préréglage choisi par l'utilisateur.
#[tauri::command]
pub fn appearance_preset_read(path: String) -> AppResult<String> {
    if std::fs::metadata(&path)?.len() > MAX_BYTES {
        return Err(AppError::InvalidInput(
            "ce fichier est trop gros pour un préréglage d'apparence".into(),
        ));
    }
    Ok(std::fs::read_to_string(path)?)
}
