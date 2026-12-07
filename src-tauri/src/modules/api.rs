//! Tuile API personnalisée : réponse JSON d'une adresse `https` choisie par l'utilisateur.
//!
//! Le backend ne fait que lire la réponse ; le chemin vers la donnée se suit côté
//! interface (voir `src/lib/modules/api`).

use std::sync::OnceLock;
use std::time::Duration;

use reqwest::redirect::Policy;

use crate::error::{AppError, AppResult};
use crate::http::network_error;

/// Taille maximale d'une réponse, en octets : au-delà, on renonce.
const MAX_BYTES: usize = 1024 * 1024;

/// Redirections suivies au plus pour une réponse.
const MAX_REDIRECTS: usize = 5;

/// Délai maximal d'une requête : la tuile affiche une erreur plutôt que d'attendre.
const TIMEOUT: Duration = Duration::from_secs(15);

/// Client dédié : il ne suit que des redirections vers https, sinon la règle
/// « https seulement » serait contournée. Le client partagé de `http.rs` n'a pas cette limite.
fn api_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(concat!("augmented-pc-deck/", env!("CARGO_PKG_VERSION")))
            .timeout(TIMEOUT)
            .redirect(Policy::custom(|attempt| {
                if attempt.previous().len() >= MAX_REDIRECTS {
                    attempt.error("trop de redirections")
                } else if attempt.url().scheme() != "https" {
                    attempt.error("redirection vers une adresse non https")
                } else {
                    attempt.follow()
                }
            }))
            .build()
            .expect("impossible de préparer le client de l'API")
    })
}

/// Lit la réponse JSON de `url`.
#[tauri::command]
pub async fn api_fetch(url: String) -> AppResult<serde_json::Value> {
    let parsed = url::Url::parse(&url)
        .ok()
        .filter(|u| u.scheme() == "https")
        .ok_or_else(|| AppError::InvalidInput(format!("adresse refusée : {url}")))?;
    let mut response = api_client()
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
