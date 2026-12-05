//! Google Agenda : connexion OAuth 2.0 en lecture seule, puis rendez-vous du jour.
//!
//! Même principe que Gmail (voir `modules/gmail`) : identifiant OAuth, jeton de
//! rafraîchissement et adresse du compte sont rangés ensemble, en JSON, dans le
//! Gestionnaire d'identification. Le jeton d'accès reste en mémoire.

use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::State;
use tokio::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::http::{client, network_error};
use crate::modules::gmail::oauth;
use crate::tokens::{Secret, TokenKind, TokenStore};

const CALENDAR_URL: &str = "https://www.googleapis.com/calendar/v3/calendars/primary";
const EVENTS_URL: &str = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
/// Seul droit demandé : lire l'agenda, sans pouvoir créer ni modifier de rendez-vous.
const SCOPE: &str = "https://www.googleapis.com/auth/calendar.readonly";

/// Marge avant l'expiration d'un jeton d'accès, pour ne pas l'utiliser trop tard.
const EXPIRY_MARGIN: Duration = Duration::from_secs(60);

/// Nombre maximal de rendez-vous renvoyés pour une journée.
const MAX_EVENTS: &str = "50";

/// Ce qui est rangé dans le Gestionnaire d'identification.
#[derive(Clone, Serialize, Deserialize)]
struct Credentials {
    client_id: String,
    client_secret: String,
    refresh_token: String,
    email: String,
}

/// Affichage masqué : ces informations ne doivent jamais finir dans le journal.
impl std::fmt::Debug for Credentials {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("Credentials(***)")
    }
}

impl Credentials {
    fn client(&self) -> oauth::Client {
        oauth::Client {
            id: self.client_id.clone(),
            secret: self.client_secret.clone(),
        }
    }
}

/// Compte Google Agenda connecté.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarAccount {
    pub email: String,
}

/// Un rendez-vous. `start` et `end` sont au format RFC 3339 (`dateTime`) ou
/// `AAAA-MM-JJ` pour une journée entière : c'est l'interface qui les lit.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEvent {
    pub id: String,
    pub title: String,
    pub start: String,
    pub end: String,
    pub all_day: bool,
    /// Page du rendez-vous dans Google Agenda.
    pub url: String,
}

/// Agenda d'une période : compte et rendez-vous, dans l'ordre de début.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Agenda {
    pub email: String,
    pub events: Vec<CalendarEvent>,
}

/// Ce que le module garde en mémoire : le jeton d'accès et son heure d'expiration.
#[derive(Default)]
pub struct CalendarState {
    access: Mutex<Option<(Secret, Instant)>>,
}

fn load(store: &TokenStore) -> AppResult<Option<Credentials>> {
    let Some(secret) = store.get(TokenKind::Calendar)? else {
        return Ok(None);
    };
    serde_json::from_str(secret.expose())
        .map(Some)
        .map_err(|_| {
            AppError::Other(
                "les informations de connexion Google Agenda sont illisibles : reconnectez-vous"
                    .into(),
            )
        })
}

fn save(store: &TokenStore, credentials: &Credentials) -> AppResult<()> {
    let json = serde_json::to_string(credentials).map_err(|e| {
        AppError::Other(format!(
            "connexion Google Agenda impossible à enregistrer : {e}"
        ))
    })?;
    store.set(TokenKind::Calendar, &json)
}

/// Traduit un refus de l'API Google Agenda en erreur lisible.
fn api_error(status: reqwest::StatusCode) -> AppError {
    match status.as_u16() {
        401 => AppError::PermissionDenied(
            "Google Agenda refuse l'accès : reconnectez-vous".into(),
        ),
        403 => AppError::PermissionDenied(
            "Google Agenda refuse l'accès : vérifiez que l'API Google Agenda est activée dans la console Google Cloud"
                .into(),
        ),
        429 => AppError::Other("limite de l'API Google Agenda atteinte : nouvel essai plus tard".into()),
        _ => AppError::Other(format!("Google Agenda a répondu « {status} »")),
    }
}

/// Jeton d'accès valide, renouvelé si besoin.
async fn access_token(state: &CalendarState, store: &TokenStore) -> AppResult<Secret> {
    let mut access = state.access.lock().await;
    if let Some((token, expires)) = access.as_ref() {
        if Instant::now() + EXPIRY_MARGIN < *expires {
            return Ok(token.clone());
        }
    }
    let credentials = load(store)?.ok_or_else(|| AppError::NotConnected("Google Agenda".into()))?;
    let tokens = oauth::refresh(&credentials.client(), &credentials.refresh_token).await?;
    let token = Secret::new(tokens.access_token);
    *access = Some((
        token.clone(),
        Instant::now() + Duration::from_secs(tokens.expires_in),
    ));
    Ok(token)
}

#[derive(Deserialize)]
struct Calendar {
    id: String,
}

/// Adresse du compte : l'identifiant de l'agenda principal.
async fn fetch_email(access_token: &str) -> AppResult<String> {
    let response = client()
        .get(CALENDAR_URL)
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| network_error("Google Agenda", e))?;
    if !response.status().is_success() {
        return Err(api_error(response.status()));
    }
    let calendar: Calendar = response
        .json()
        .await
        .map_err(|e| network_error("Google Agenda", e))?;
    Ok(calendar.id)
}

/// Un rendez-vous tel que l'API le renvoie (seuls les champs utiles sont lus).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApiEvent {
    id: String,
    #[serde(default)]
    summary: Option<String>,
    #[serde(default)]
    status: Option<String>,
    #[serde(default)]
    html_link: Option<String>,
    start: ApiTime,
    end: ApiTime,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApiTime {
    #[serde(default)]
    date_time: Option<String>,
    #[serde(default)]
    date: Option<String>,
}

#[derive(Deserialize)]
struct ApiEvents {
    #[serde(default)]
    items: Vec<ApiEvent>,
}

/// Convertit la réponse de l'API en rendez-vous, sans les annulés ni les vides.
fn to_events(items: Vec<ApiEvent>) -> Vec<CalendarEvent> {
    items
        .into_iter()
        .filter(|event| event.status.as_deref() != Some("cancelled"))
        .filter_map(|event| {
            let (start, end, all_day) = match (event.start.date_time, event.start.date) {
                (Some(start), _) => (start, event.end.date_time.unwrap_or_default(), false),
                (None, Some(day)) => (day, event.end.date.unwrap_or_default(), true),
                (None, None) => return None,
            };
            Some(CalendarEvent {
                title: event
                    .summary
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or_else(|| "(Sans titre)".into()),
                url: event.html_link.unwrap_or_default(),
                id: event.id,
                start,
                end,
                all_day,
            })
        })
        .collect()
}

/// Connecte un compte Google Agenda : ouvre la page de connexion de Google dans le
/// navigateur et attend l'accord de l'utilisateur (5 minutes au plus).
/// Sans ID client ni code secret, reprend ceux déjà enregistrés (reconnexion).
#[tauri::command]
pub async fn calendar_connect(
    state: State<'_, CalendarState>,
    store: State<'_, TokenStore>,
    client_id: String,
    client_secret: String,
) -> AppResult<CalendarAccount> {
    let (client_id, client_secret) = (client_id.trim(), client_secret.trim());
    let client = if client_id.is_empty() && client_secret.is_empty() {
        load(&store)?.map(|c| c.client()).ok_or_else(|| {
            AppError::InvalidInput("l'ID client et le code secret sont nécessaires".into())
        })?
    } else {
        oauth::Client {
            id: client_id.to_string(),
            secret: client_secret.to_string(),
        }
    };
    if client.id.is_empty() || client.secret.is_empty() {
        return Err(AppError::InvalidInput(
            "l'ID client et le code secret sont nécessaires".into(),
        ));
    }
    if !client.id.ends_with(".apps.googleusercontent.com") {
        return Err(AppError::InvalidInput(
            "l'ID client se termine par « .apps.googleusercontent.com »".into(),
        ));
    }
    let tokens = oauth::login(&client, SCOPE, |url| {
        open::that_detached(url)
            .map_err(|e| AppError::Other(format!("impossible d'ouvrir le navigateur : {e}")))
    })
    .await?;
    let refresh_token = tokens.refresh_token.ok_or_else(|| {
        AppError::Other("Google n'a pas renvoyé de jeton de rafraîchissement : réessayez".into())
    })?;
    let email = fetch_email(&tokens.access_token).await?;
    save(
        &store,
        &Credentials {
            client_id: client.id,
            client_secret: client.secret,
            refresh_token,
            email: email.clone(),
        },
    )?;
    *state.access.lock().await = Some((
        Secret::new(tokens.access_token),
        Instant::now() + Duration::from_secs(tokens.expires_in),
    ));
    log::info!("compte Google Agenda connecté");
    Ok(CalendarAccount { email })
}

/// Compte connecté, ou `None`. Ne fait aucune requête : l'adresse est enregistrée.
#[tauri::command]
pub fn calendar_account(store: State<'_, TokenStore>) -> AppResult<Option<CalendarAccount>> {
    Ok(load(&store)?.map(|c| CalendarAccount { email: c.email }))
}

/// Déconnecte le compte : l'accès est révoqué chez Google et tout est effacé.
#[tauri::command]
pub async fn calendar_disconnect(
    state: State<'_, CalendarState>,
    store: State<'_, TokenStore>,
) -> AppResult<()> {
    // Une connexion illisible doit pouvoir être effacée quand même.
    if let Ok(Some(credentials)) = load(&store) {
        oauth::revoke(&credentials.refresh_token).await;
    }
    *state.access.lock().await = None;
    store.delete(TokenKind::Calendar)
}

/// Rendez-vous qui chevauchent la période `from`–`to` (dates RFC 3339, fournies par l'interface
/// qui connaît le fuseau horaire de l'utilisateur).
#[tauri::command]
pub async fn calendar_agenda(
    state: State<'_, CalendarState>,
    store: State<'_, TokenStore>,
    from: String,
    to: String,
) -> AppResult<Agenda> {
    let token = access_token(&state, &store).await?;
    let email = load(&store)?.map(|c| c.email).unwrap_or_default();
    let response = client()
        .get(EVENTS_URL)
        .bearer_auth(token.expose())
        .query(&[
            ("timeMin", from.as_str()),
            ("timeMax", to.as_str()),
            ("singleEvents", "true"),
            ("orderBy", "startTime"),
            ("maxResults", MAX_EVENTS),
        ])
        .send()
        .await
        .map_err(|e| network_error("Google Agenda", e))?;
    if !response.status().is_success() {
        return Err(api_error(response.status()));
    }
    let body: ApiEvents = response
        .json()
        .await
        .map_err(|e| network_error("Google Agenda", e))?;
    Ok(Agenda {
        email,
        events: to_events(body.items),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tokens::MemoryBackend;

    fn credentials() -> Credentials {
        Credentials {
            client_id: "123.apps.googleusercontent.com".into(),
            client_secret: "GOCSPX-secret".into(),
            refresh_token: "1//rafraichir".into(),
            email: "moi@gmail.com".into(),
        }
    }

    #[test]
    fn credentials_are_saved_and_read_back() {
        let store = TokenStore::new(MemoryBackend::default());
        assert!(load(&store).unwrap().is_none());
        save(&store, &credentials()).unwrap();
        let read = load(&store).unwrap().unwrap();
        assert_eq!(read.email, "moi@gmail.com");
        assert_eq!(read.refresh_token, "1//rafraichir");
    }

    #[test]
    fn explains_api_refusals() {
        assert_eq!(
            api_error(reqwest::StatusCode::UNAUTHORIZED).code(),
            "permission_denied"
        );
        assert!(api_error(reqwest::StatusCode::FORBIDDEN)
            .to_string()
            .contains("API Google Agenda"));
    }

    #[tokio::test]
    async fn without_account_the_access_token_is_a_clear_error() {
        let store = TokenStore::new(MemoryBackend::default());
        let error = access_token(&CalendarState::default(), &store)
            .await
            .unwrap_err();
        assert_eq!(error.code(), "not_connected");
        assert!(error.to_string().contains("Google Agenda"));
    }

    #[test]
    fn timed_and_all_day_events_are_read_and_cancelled_ones_dropped() {
        let json = r#"{ "items": [
            { "id": "a", "summary": "Point équipe", "htmlLink": "https://calendar.google.com/a",
              "start": { "dateTime": "2026-12-05T09:30:00+01:00" },
              "end": { "dateTime": "2026-12-05T10:00:00+01:00" } },
            { "id": "b", "start": { "date": "2026-12-05" }, "end": { "date": "2026-12-06" } },
            { "id": "c", "status": "cancelled", "summary": "Annulé",
              "start": { "dateTime": "2026-12-05T11:00:00+01:00" },
              "end": { "dateTime": "2026-12-05T12:00:00+01:00" } }
        ] }"#;
        let body: ApiEvents = serde_json::from_str(json).unwrap();
        let events = to_events(body.items);
        assert_eq!(events.len(), 2);
        assert_eq!(events[0].title, "Point équipe");
        assert!(!events[0].all_day);
        assert_eq!(events[0].start, "2026-12-05T09:30:00+01:00");
        assert_eq!(events[1].title, "(Sans titre)");
        assert!(events[1].all_day);
        assert_eq!(events[1].start, "2026-12-05");
    }
}
