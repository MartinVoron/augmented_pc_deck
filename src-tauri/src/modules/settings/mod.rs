//! Paramètres : configuration enregistrée sur le PC.
//!
//! Le fichier `config.json` est dans `%APPDATA%\fr.martinvoron.augmented-pc-deck\`.
//! Il porte un numéro de version (voir [`config::CURRENT_VERSION`]) pour pouvoir
//! migrer les anciens fichiers quand le format change.

pub mod background;
pub mod config;
pub mod presets;
pub mod store;

use tauri::{AppHandle, Manager, Runtime, State};

pub use config::Config;
pub use store::ConfigStore;

use crate::error::{AppError, AppResult};
use crate::notifications::NotificationSettings;
use crate::{dock, shortcut, window};

/// Charge la configuration au démarrage et la rend disponible aux commandes.
pub fn init<R: Runtime>(app: &AppHandle<R>) -> AppResult<()> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| AppError::Other(format!("dossier de configuration introuvable : {e}")))?;
    let store = ConfigStore::load(&dir);
    log::info!("configuration chargée depuis {}", store.path().display());
    apply(app, &store.get());
    app.manage(store);
    Ok(())
}

/// Applique les réglages qui concernent d'autres parties de l'application.
fn apply<R: Runtime>(app: &AppHandle<R>, config: &Config) {
    let notifications = app.state::<NotificationSettings>();
    notifications.set_enabled(config.general.notifications_enabled);
    notifications.set_focus(config.general.focus_mode);
    shortcut::apply(app, &config.window.toggle_shortcut);
    // Ancrée en encoche, la fenêtre ignore le premier plan et le plein écran.
    if !dock::apply(app, &config.window) {
        window::apply(app, &config.window);
    }
}

/// Renvoie la configuration actuelle.
#[tauri::command]
pub fn settings_get(store: State<'_, ConfigStore>) -> AppResult<Config> {
    Ok(store.get())
}

/// Remplace une section de premier niveau de la configuration (`window`, `layout`…),
/// l'enregistre et l'applique tout de suite. Renvoie la configuration à jour.
#[tauri::command]
pub fn settings_update<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, ConfigStore>,
    section: String,
    value: serde_json::Value,
) -> AppResult<Config> {
    let saved = store.set_section(&section, value)?;
    apply(&app, &saved);
    Ok(saved)
}
