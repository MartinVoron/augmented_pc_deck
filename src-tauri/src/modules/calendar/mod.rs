//! Google Agenda : rendez-vous du jour, avec la connexion Google commune à Gmail.
//!
//! Gmail et l'agenda partagent une seule connexion (voir `modules/gmail`) : l'agenda
//! n'a pas d'identifiant ni de jeton à lui. Le jeton d'accès reste en mémoire.

use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::State;
use tokio::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::http::{client, network_error};
use crate::modules::gmail::{self, oauth, Credentials, GmailState};
use crate::tokens::{Secret, TokenKind, TokenStore};

const EVENTS_URL: &str = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/// Marge avant l'expiration d'un jeton d'accès, pour ne pas l'utiliser trop tard.
const EXPIRY_MARGIN: Duration = Duration::from_secs(60);

/// Nombre maximal de rendez-vous renvoyés pour une journée.
const MAX_EVENTS: &str = "50";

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

/// Connexion Google, une fois le droit à l'agenda accordé (voir `gmail::connect_google`).
fn load(store: &TokenStore) -> AppResult<Option<Credentials>> {
    Ok(gmail::load(store)?.filter(|credentials| credentials.calendar))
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

/// Accorde le droit à l'agenda : même connexion Google que Gmail (ouvre le navigateur,
/// 5 minutes au plus). Sans ID client ni code secret, reprend ceux déjà enregistrés.
#[tauri::command]
pub async fn calendar_connect(
    state: State<'_, CalendarState>,
    gmail_state: State<'_, GmailState>,
    store: State<'_, TokenStore>,
    client_id: String,
    client_secret: String,
) -> AppResult<CalendarAccount> {
    let login = gmail::connect_google(&store, &client_id, &client_secret).await?;
    gmail::clear_caches(&gmail_state).await;
    *state.access.lock().await = Some((login.access, Instant::now() + login.expires));
    // Ancienne connexion propre à l'agenda, remplacée par la connexion Google commune.
    store.delete(TokenKind::Calendar)?;
    log::info!("droit Google Agenda accordé");
    Ok(CalendarAccount { email: login.email })
}

/// Vide le jeton d'accès de l'agenda (après une connexion ou une déconnexion Google).
pub(crate) async fn clear_access(state: &CalendarState) {
    *state.access.lock().await = None;
}

/// Compte connecté, ou `None`. Ne fait aucune requête : l'adresse est enregistrée.
#[tauri::command]
pub fn calendar_account(store: State<'_, TokenStore>) -> AppResult<Option<CalendarAccount>> {
    Ok(load(&store)?.map(|c| CalendarAccount { email: c.email }))
}

/// Déconnecte la connexion Google : Gmail et l'agenda ne sont plus connectés.
#[tauri::command]
pub async fn calendar_disconnect(
    state: State<'_, CalendarState>,
    gmail_state: State<'_, GmailState>,
    store: State<'_, TokenStore>,
) -> AppResult<()> {
    gmail::forget(&gmail_state, &state, &store).await?;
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

    #[test]
    fn a_google_connection_without_calendar_right_is_not_an_agenda() {
        let store = TokenStore::new(MemoryBackend::default());
        // Connexion Gmail seule (avant le droit à l'agenda) : l'agenda n'est pas connecté.
        store
            .set(
                TokenKind::Gmail,
                r#"{"client_id":"123.apps.googleusercontent.com","client_secret":"s","refresh_token":"r","email":"moi@gmail.com"}"#,
            )
            .unwrap();
        assert!(load(&store).unwrap().is_none());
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
