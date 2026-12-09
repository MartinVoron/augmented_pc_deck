//! Alertes d'autres applications : les notifications Windows (toasts) reçues par
//! l'API officielle `UserNotificationListener`. Chaque nouvelle alerte est envoyée à
//! l'interface avec [`ALERT_EVENT`], pour l'encoche. Sous Linux, il n'y a pas de source.
//!
//! Les notifications déjà présentes au lancement ne sont pas annoncées.

use std::collections::{HashSet, VecDeque};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::error::AppResult;

/// Événement envoyé à l'interface pour chaque nouvelle alerte.
pub const ALERT_EVENT: &str = "alert-received";

/// Intervalle de lecture des notifications Windows.
const WATCH_INTERVAL: Duration = Duration::from_secs(2);

/// Nombre d'alertes gardées en mémoire.
const RECENT_LIMIT: usize = 20;

/// Une notification reçue d'une autre application.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Alert {
    pub id: u32,
    /// Nom affiché de l'application qui a envoyé la notification.
    pub app: String,
    pub title: String,
    pub body: String,
    /// Heure de réception, en millisecondes depuis 1970.
    pub received_at: i64,
}

/// Mémoire du module.
#[derive(Default)]
pub struct AlertsState {
    recent: Mutex<VecDeque<Alert>>,
}

/// Lance la lecture des notifications en arrière-plan.
pub fn start(app: &AppHandle) {
    let app = app.clone();
    thread::spawn(move || {
        let mut seen: HashSet<u32> = HashSet::new();
        let mut first = true;
        let mut failing = false;
        loop {
            match platform::listen() {
                Ok(alerts) => {
                    failing = false;
                    let current: HashSet<u32> = alerts.iter().map(|a| a.id).collect();
                    for alert in alerts {
                        if !seen.contains(&alert.id) && !first {
                            remember(&app, &alert);
                            if let Err(e) = app.emit(ALERT_EVENT, &alert) {
                                log::warn!("alerte : envoi impossible : {e}");
                            }
                        }
                    }
                    seen = current;
                    first = false;
                }
                Err(e) => {
                    // L'erreur (accès refusé, par exemple) revient à chaque tour : elle n'est notée qu'une fois.
                    if !failing {
                        log::warn!("alertes : {e}");
                    }
                    failing = true;
                }
            }
            thread::sleep(WATCH_INTERVAL);
        }
    });
}

fn remember(app: &AppHandle, alert: &Alert) {
    let state = app.state::<AlertsState>();
    let Ok(mut recent) = state.recent.lock() else {
        return;
    };
    recent.push_front(alert.clone());
    recent.truncate(RECENT_LIMIT);
}

/// Alertes récentes, de la plus récente à la plus ancienne.
#[tauri::command]
pub fn alerts_recent(state: tauri::State<AlertsState>) -> AppResult<Vec<Alert>> {
    let recent = state
        .recent
        .lock()
        .map_err(|_| crate::error::AppError::Other("alertes inaccessibles".into()))?;
    Ok(recent.iter().cloned().collect())
}

#[cfg(windows)]
mod platform {
    use windows::Foundation::DateTime;
    use windows::UI::Notifications::Management::{
        UserNotificationListener, UserNotificationListenerAccessStatus,
    };
    use windows::UI::Notifications::{
        KnownNotificationBindings, NotificationKinds, UserNotification,
    };

    use super::Alert;
    use crate::error::{AppError, AppResult};

    /// Écart entre l'époque Windows (1601) et Unix (1970), en millisecondes.
    const WINDOWS_EPOCH_OFFSET_MS: i64 = 11_644_473_600_000;

    /// Nom affiché de l'application : les alertes de l'application elle-même sont ignorées.
    const OWN_NAME: &str = "Augmented PC Deck";

    fn windows_error(e: windows::core::Error) -> AppError {
        AppError::Other(format!("les notifications Windows ne répondent pas : {e}"))
    }

    /// Notifications Toast présentes dans le centre de notifications, sans celles de l'application.
    pub fn listen() -> AppResult<Vec<Alert>> {
        let listener = UserNotificationListener::Current().map_err(windows_error)?;
        let access = listener.GetAccessStatus().map_err(windows_error)?;
        if access != UserNotificationListenerAccessStatus::Allowed {
            // Demande d'accès : Windows n'affiche sa boîte de dialogue qu'une fois.
            let asked = listener
                .RequestAccessAsync()
                .and_then(|op| op.join())
                .map_err(windows_error)?;
            if asked != UserNotificationListenerAccessStatus::Allowed {
                return Err(AppError::PermissionDenied(
                    "l'accès aux notifications Windows est refusé (Paramètres > Confidentialité > Notifications)".into(),
                ));
            }
        }
        let notifications = listener
            .GetNotificationsAsync(NotificationKinds::Toast)
            .and_then(|op| op.join())
            .map_err(windows_error)?;
        let count = notifications.Size().map_err(windows_error)?;
        let mut alerts = Vec::new();
        for index in 0..count {
            let notification = notifications.GetAt(index).map_err(windows_error)?;
            if let Some(alert) = read(&notification) {
                if alert.app != OWN_NAME {
                    alerts.push(alert);
                }
            }
        }
        Ok(alerts)
    }

    /// Lit une notification ; `None` si elle est illisible ou vide.
    fn read(notification: &UserNotification) -> Option<Alert> {
        let id = notification.Id().ok()?;
        let app = notification
            .AppInfo()
            .ok()?
            .DisplayInfo()
            .ok()?
            .DisplayName()
            .ok()?
            .to_string();
        let received_at = notification
            .CreationTime()
            .ok()
            .map(to_unix_ms)
            .unwrap_or_default();
        let texts = visual_texts(notification).unwrap_or_default();
        let title = texts.first().cloned().unwrap_or_default();
        let body = texts.iter().skip(1).cloned().collect::<Vec<_>>().join(" ");
        if title.is_empty() && body.is_empty() {
            return None;
        }
        Some(Alert {
            id,
            app,
            title,
            body,
            received_at,
        })
    }

    /// Textes de la liaison « toast générique » (titre puis lignes).
    fn visual_texts(notification: &UserNotification) -> windows::core::Result<Vec<String>> {
        let binding = notification
            .Notification()?
            .Visual()?
            .GetBinding(&KnownNotificationBindings::ToastGeneric()?)?;
        let elements = binding.GetTextElements()?;
        let count = elements.Size()?;
        let mut texts = Vec::new();
        for index in 0..count {
            let text = elements.GetAt(index)?.Text()?.to_string();
            if !text.trim().is_empty() {
                texts.push(text.trim().to_string());
            }
        }
        Ok(texts)
    }

    fn to_unix_ms(time: DateTime) -> i64 {
        // Temps Windows : intervalles de 100 ns depuis le 1er janvier 1601.
        time.UniversalTime / 10_000 - WINDOWS_EPOCH_OFFSET_MS
    }
}

#[cfg(not(windows))]
mod platform {
    use super::Alert;
    use crate::error::AppResult;

    /// Pas de source d'alertes hors Windows.
    pub fn listen() -> AppResult<Vec<Alert>> {
        Ok(Vec::new())
    }
}
