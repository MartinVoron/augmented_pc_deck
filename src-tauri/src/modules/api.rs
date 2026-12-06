//! Tuile API personnalisée : réponse JSON d'une adresse `https` choisie par l'utilisateur.
//!
//! Le backend ne fait que lire la réponse ; le chemin vers la donnée se suit côté
//! interface (voir `src/lib/modules/api`).

use crate::error::{AppError, AppResult};
use crate::http::{client, network_error};

/// Taille maximale d'une réponse, en octets : au-delà, on renonce.
const MAX_BYTES: usize = 1024 * 1024;

/// Lit la réponse JSON de `url`.
#[tauri::command]
pub async fn api_fetch(url: String) -> AppResult<serde_json::Value> {
    let parsed = url::Url::parse(&url)
        .ok()
        .filter(|u| u.scheme() == "https")
        .ok_or_else(|| AppError::InvalidInput(format!("adresse refusée : {url}")))?;
    let mut response = client()
        .get(parsed)
        .send()
        .await
        .map_err(|e| network_error("L'API", e))?;
    let status = response.status();
    if !status.is_success() {
        return Err(AppError::Other(format!("l'API répond {}", status.as_u16())));
    }
    if response
        .content_length()
        .is_some_and(|length| length > MAX_BYTES as u64)
    {
        return Err(AppError::Other("la réponse est trop volumineuse".into()));
    }
    // La limite s'applique pendant le téléchargement, même sans `Content-Length`.
    let mut body: Vec<u8> = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| network_error("L'API", e))?
    {
        if body.len() + chunk.len() > MAX_BYTES {
            return Err(AppError::Other("la réponse est trop volumineuse".into()));
        }
        body.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&body)
        .map_err(|_| AppError::Other("la réponse n'est pas du JSON".into()))
}
