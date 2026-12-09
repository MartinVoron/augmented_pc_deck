//! Trello : connexion avec une clé et un jeton, puis cartes qui me sont assignées.
//!
//! La clé et le jeton sont vérifiés auprès de l'API (`GET /members/me`) avant d'être
//! rangés ensemble dans le Gestionnaire d'identification, sous la forme `clé:jeton`.
//! L'interface ne les revoit jamais ensuite.
//!
//! Une carte « assignée » est une carte dont je suis membre, et qui n'est pas archivée.

use reqwest::StatusCode;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::http::{client, network_error};
use crate::tokens::{Secret, TokenKind, TokenStore};

const API: &str = "https://api.trello.com/1";

/// Nombre de cartes gardées dans la tuile.
const PER_LIST: usize = 30;

/// Compte Trello connecté, tel qu'affiché dans les paramètres.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrelloAccount {
    pub username: String,
    pub full_name: Option<String>,
}

/// Réponse de `GET /members/me` (seuls les champs utiles).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Member {
    username: String,
    full_name: Option<String>,
}

/// Une carte assignée, telle qu'affichée dans la tuile.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrelloCard {
    pub name: String,
    /// Tableau qui contient la carte.
    pub board: String,
    /// Page de la carte dans Trello.
    pub url: String,
    /// Échéance (ISO 8601), si elle existe.
    pub due: Option<String>,
    /// Dernière activité sur la carte (ISO 8601).
    pub updated_at: String,
}

/// Cartes assignées : les plus récentes, et le nombre total.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrelloCards {
    pub cards: Vec<TrelloCard>,
    pub total: usize,
}

/// Réponse de `GET /members/me/cards` (seuls les champs utiles).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApiCard {
    name: String,
    short_url: String,
    due: Option<String>,
    date_last_activity: String,
    board: Option<ApiBoard>,
}

#[derive(Deserialize)]
struct ApiBoard {
    name: String,
}

/// Clé et jeton Trello, lus depuis le magasin de jetons.
struct Credentials {
    key: String,
    token: String,
}

impl Credentials {
    /// Lit la forme `clé:jeton` rangée dans le magasin.
    fn parse(stored: &str) -> AppResult<Self> {
        let (key, token) = stored.split_once(':').ok_or_else(|| {
            AppError::Other("identifiants Trello illisibles : reconnectez Trello".into())
        })?;
        Ok(Self {
            key: key.to_string(),
            token: token.to_string(),
        })
    }
}

/// Traduit un refus de Trello en erreur lisible.
fn check_status(status: StatusCode) -> AppResult<()> {
    if status.is_success() {
        return Ok(());
    }
    match status {
        StatusCode::UNAUTHORIZED => Err(AppError::PermissionDenied(
            "Trello refuse la clé ou le jeton : ils sont incorrects, révoqués ou expirés".into(),
        )),
        StatusCode::TOO_MANY_REQUESTS => Err(AppError::Other(
            "limite de l'API Trello atteinte : nouvel essai dans quelques minutes".into(),
        )),
        _ => Err(AppError::Other(format!("Trello a répondu « {status} »"))),
    }
}

/// Appelle l'API Trello. La clé et le jeton partent en paramètres de requête.
async fn get_json<T: DeserializeOwned>(
    creds: &Credentials,
    path: &str,
    params: &[(&str, &str)],
) -> AppResult<T> {
    let mut query = vec![("key", creds.key.as_str()), ("token", creds.token.as_str())];
    query.extend_from_slice(params);
    let response = client()
        .get(format!("{API}{path}"))
        .query(&query)
        .send()
        .await
        // L'URL porte la clé et le jeton : on la retire avant tout message d'erreur.
        .map_err(|e| network_error("Trello", e.without_url()))?;
    check_status(response.status())?;
    response
        .json()
        .await
        .map_err(|e| network_error("Trello", e.without_url()))
}

async fn fetch_account(creds: &Credentials) -> AppResult<TrelloAccount> {
    let member: Member = get_json(creds, "/members/me", &[("fields", "username,fullName")]).await?;
    Ok(TrelloAccount {
        username: member.username,
        full_name: member.full_name.filter(|n| !n.is_empty()),
    })
}

/// Identifiants enregistrés, ou erreur claire s'il n'y en a pas.
fn stored_credentials(store: &TokenStore) -> AppResult<Credentials> {
    let secret: Secret = store
        .get(TokenKind::Trello)?
        .ok_or_else(|| AppError::NotConnected("Trello".into()))?;
    Credentials::parse(secret.expose())
}

/// Vérifie la clé et le jeton auprès de Trello, puis les enregistre s'ils sont acceptés.
#[tauri::command]
pub async fn trello_connect(
    store: State<'_, TokenStore>,
    key: String,
    token: String,
) -> AppResult<TrelloAccount> {
    let (key, token) = (key.trim().to_string(), token.trim().to_string());
    if key.is_empty() || token.is_empty() {
        return Err(AppError::InvalidInput(
            "la clé et le jeton sont obligatoires".into(),
        ));
    }
    if key.contains(':') || token.contains(':') {
        return Err(AppError::InvalidInput(
            "la clé ou le jeton contient un caractère interdit".into(),
        ));
    }
    let account = fetch_account(&Credentials {
        key: key.clone(),
        token: token.clone(),
    })
    .await?;
    store.set(TokenKind::Trello, &format!("{key}:{token}"))?;
    Ok(account)
}

/// Compte connecté, ou `null` si aucun identifiant n'est enregistré.
#[tauri::command]
pub async fn trello_account(store: State<'_, TokenStore>) -> AppResult<Option<TrelloAccount>> {
    match store.get(TokenKind::Trello)? {
        Some(secret) => {
            let creds = Credentials::parse(secret.expose())?;
            fetch_account(&creds).await.map(Some)
        }
        None => Ok(None),
    }
}

/// Supprime la clé et le jeton.
#[tauri::command]
pub fn trello_disconnect(store: State<'_, TokenStore>) -> AppResult<()> {
    store.delete(TokenKind::Trello)
}

/// Cartes non archivées dont je suis membre, les plus récemment touchées d'abord.
#[tauri::command]
pub async fn trello_cards(store: State<'_, TokenStore>) -> AppResult<TrelloCards> {
    let creds = stored_credentials(&store)?;
    let mut cards: Vec<ApiCard> = get_json(
        &creds,
        "/members/me/cards",
        &[
            ("filter", "open"),
            ("fields", "name,shortUrl,due,dateLastActivity"),
            ("board", "true"),
            ("board_fields", "name"),
        ],
    )
    .await?;
    cards.sort_by(|a, b| b.date_last_activity.cmp(&a.date_last_activity));
    let total = cards.len();
    let cards = cards
        .into_iter()
        .take(PER_LIST)
        .map(|card| TrelloCard {
            name: card.name,
            board: card.board.map(|b| b.name).unwrap_or_default(),
            url: card.short_url,
            due: card.due,
            updated_at: card.date_last_activity,
        })
        .collect();
    Ok(TrelloCards { cards, total })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lit_la_forme_cle_jeton() {
        let creds = Credentials::parse("cle123:jeton456").unwrap();
        assert_eq!(creds.key, "cle123");
        assert_eq!(creds.token, "jeton456");
    }

    #[test]
    fn refuse_une_forme_illisible() {
        assert!(Credentials::parse("sans-separateur").is_err());
    }

    #[test]
    fn traduit_un_refus_de_clé() {
        assert!(matches!(
            check_status(StatusCode::UNAUTHORIZED),
            Err(AppError::PermissionDenied(_))
        ));
        assert!(check_status(StatusCode::OK).is_ok());
    }
}
