//! Raccourci clavier global (réglage `window.toggleShortcut`, Ctrl+Alt+Espace par
//! défaut) : il ouvre ou replie l'encoche, ou montre ou masque la fenêtre normale.
//!
//! Le greffon `global-shortcut` le gère sous Windows et Linux X11. Sous Wayland
//! (COSMIC…), une application ne peut pas prendre de raccourci global : le bureau
//! doit lancer `augmented-pc-deck --toggle-notch`, que la copie déjà ouverte reçoit
//! (voir `window::single_instance_plugin`).

use std::str::FromStr;
use std::sync::Mutex;

use serde::Serialize;
use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Manager, Runtime, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState as KeyState};

use crate::window::MAIN;

/// Raccourci par défaut.
pub const DEFAULT: &str = "Ctrl+Alt+Space";

/// Argument qui ouvre ou replie l'encoche de la copie déjà lancée.
pub const TOGGLE_ARG: &str = "--toggle-notch";

/// Vrai si `args` (programme compris, ignoré) demandent d'ouvrir ou replier l'encoche.
pub fn wants_toggle<I: IntoIterator<Item = String>>(args: I) -> bool {
    args.into_iter().skip(1).any(|arg| arg == TOGGLE_ARG)
}

/// Indique si l'application peut prendre un raccourci global : pas sous Wayland.
pub fn supported() -> bool {
    !crate::display::wayland_session()
}

/// État du raccourci, pour les paramètres.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Registration {
    /// Raccourci actif.
    Active,
    /// Aucun raccourci choisi.
    #[default]
    Disabled,
    /// Pris par une autre application (ou refusé par le système).
    Taken,
    /// Raccourci illisible.
    Invalid,
    /// Raccourcis globaux impossibles ici (Wayland).
    Unavailable,
}

/// Ce que les paramètres affichent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutStatus {
    pub state: Registration,
    /// Commande qui ouvre ou replie l'encoche, à lier dans les raccourcis du bureau.
    pub command: String,
}

#[derive(Debug, Default)]
struct Inner {
    /// Réglage déjà appliqué (`None` : jamais).
    applied: Option<String>,
    registered: Option<Shortcut>,
    state: Registration,
}

/// Raccourci enregistré auprès du système.
#[derive(Debug, Default)]
pub struct ShortcutState(Mutex<Inner>);

/// Greffon des raccourcis globaux : chaque appui ouvre ou replie l'encoche.
/// À n'ajouter que si [`supported`].
pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _shortcut, event| {
            if event.state() == KeyState::Pressed {
                toggle(app);
            }
        })
        .build()
}

/// Ouvre ou replie l'encoche. En fenêtre normale : la masque si elle est au
/// premier plan, sinon l'affiche.
pub fn toggle<R: Runtime>(app: &AppHandle<R>) {
    if crate::dock::toggle(app) {
        return;
    }
    let Some(window) = app.get_webview_window(MAIN) else {
        return;
    };
    let shown = window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false);
    if shown && window.is_focused().unwrap_or(false) {
        let _ = window.hide();
    } else {
        crate::window::show(app);
    }
}

/// Enregistre le raccourci `wanted` (vide : aucun) à la place du précédent.
pub fn apply<R: Runtime>(app: &AppHandle<R>, wanted: &str) {
    let state = app.state::<ShortcutState>();
    let mut inner = state.0.lock().unwrap_or_else(|e| e.into_inner());
    if inner.applied.as_deref() == Some(wanted) {
        return;
    }
    inner.applied = Some(wanted.to_string());
    if !supported() {
        inner.state = Registration::Unavailable;
        return;
    }
    let shortcuts = app.global_shortcut();
    if let Some(previous) = inner.registered.take() {
        if let Err(e) = shortcuts.unregister(previous) {
            log::warn!("impossible de libérer l'ancien raccourci : {e}");
        }
    }
    inner.state = match parse(wanted) {
        None => Registration::Disabled,
        Some(Err(())) => {
            log::warn!("raccourci illisible : « {wanted} »");
            Registration::Invalid
        }
        Some(Ok(shortcut)) => match shortcuts.register(shortcut) {
            Ok(()) => {
                log::info!("raccourci global : {wanted}");
                inner.registered = Some(shortcut);
                Registration::Active
            }
            Err(e) => {
                log::warn!("raccourci « {wanted} » refusé, sans doute déjà pris : {e}");
                Registration::Taken
            }
        },
    };
}

/// Lit un raccourci. `None` : aucun (réglage vide).
fn parse(text: &str) -> Option<Result<Shortcut, ()>> {
    let text = text.trim();
    if text.is_empty() {
        return None;
    }
    Some(Shortcut::from_str(text).map_err(|_| ()))
}

/// Commande à lier dans les raccourcis du bureau : le programme (le fichier
/// AppImage s'il y en a un) suivi de [`TOGGLE_ARG`].
fn command() -> String {
    let program = std::env::var("APPIMAGE")
        .ok()
        .filter(|path| !path.is_empty())
        .or_else(|| {
            std::env::current_exe()
                .ok()
                .map(|path| path.display().to_string())
        })
        .unwrap_or_else(|| "augmented-pc-deck".into());
    let program = if program.contains(' ') {
        format!("\"{program}\"")
    } else {
        program
    };
    format!("{program} {TOGGLE_ARG}")
}

/// État du raccourci, pour les paramètres.
#[tauri::command]
pub fn shortcut_status(state: State<'_, ShortcutState>) -> ShortcutStatus {
    let inner = state.0.lock().unwrap_or_else(|e| e.into_inner());
    ShortcutStatus {
        state: inner.state,
        command: command(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn the_toggle_argument_is_recognized() {
        assert!(wants_toggle(args(&["augmented-pc-deck", "--toggle-notch"])));
        assert!(!wants_toggle(args(&["augmented-pc-deck"])));
        assert!(!wants_toggle(args(&["--toggle-notch"])));
    }

    #[test]
    fn the_default_shortcut_is_readable() {
        assert!(matches!(parse(DEFAULT), Some(Ok(_))));
        assert!(matches!(parse("Ctrl+Shift+F12"), Some(Ok(_))));
    }

    #[test]
    fn an_empty_shortcut_means_none_and_nonsense_is_invalid() {
        assert!(parse("  ").is_none());
        assert!(matches!(parse("Ctrl+Pomme"), Some(Err(()))));
    }

    #[test]
    fn the_command_ends_with_the_toggle_argument() {
        assert!(command().ends_with(" --toggle-notch"));
    }
}
