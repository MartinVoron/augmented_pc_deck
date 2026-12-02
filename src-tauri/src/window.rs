//! Fenêtre principale : position retenue, options d'affichage, démarrage avec la session
//! et icône dans la zone de notification.

use tauri::menu::{Menu, MenuItem};
use tauri::plugin::TauriPlugin;
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Runtime, Window, WindowEvent};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_window_state::StateFlags;

use crate::error::{AppError, AppResult};
use crate::modules::settings::config::WindowSettings;

/// Nom de la fenêtre principale (voir `tauri.conf.json`).
pub(crate) const MAIN: &str = "main";

/// Retient la taille, la position (donc l'écran) et l'agrandissement de la fenêtre.
/// Le plein écran n'en fait pas partie : il vient de la configuration.
pub fn state_plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri_plugin_window_state::Builder::new()
        .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
        .build()
}

/// Argument passé par le lancement à l'ouverture de la session : l'application démarre
/// dans la zone de notification, fenêtre masquée.
pub const HIDDEN_ARG: &str = "--hidden";

/// Lance l'application à l'ouverture de la session (activé depuis les paramètres) :
/// registre sous Windows, fichier `.desktop` dans `~/.config/autostart` sous Linux.
/// Le lancement passe [`HIDDEN_ARG`] pour ne pas ouvrir la fenêtre.
pub fn autostart_plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri_plugin_autostart::Builder::new()
        .args([HIDDEN_ARG])
        .build()
}

/// Vrai si l'application a été lancée par l'ouverture de la session ([`HIDDEN_ARG`]).
/// Le premier argument (le programme) est ignoré.
pub fn started_hidden<I: IntoIterator<Item = String>>(args: I) -> bool {
    args.into_iter().skip(1).any(|arg| arg == HIDDEN_ARG)
}

/// Réécrit l'entrée de démarrage si elle existe déjà, pour qu'une entrée enregistrée
/// par une ancienne version (sans [`HIDDEN_ARG`]) reçoive l'argument.
pub fn refresh_autostart<R: Runtime>(app: &AppHandle<R>) {
    let autolaunch = app.autolaunch();
    if let Ok(true) = autolaunch.is_enabled() {
        if let Err(e) = autolaunch.enable() {
            log::warn!("impossible de mettre à jour le lancement au démarrage : {e}");
        }
    }
}

/// Une seule copie de l'application à la fois. Relancer l'application (menu Démarrer,
/// raccourci) réaffiche la fenêtre de la copie déjà lancée, puis la nouvelle s'arrête :
/// pas de deuxième icône, pas de conflit sur le port du serveur Claude ni sur `config.json`.
/// Relancée avec `--toggle-notch`, elle ouvre ou replie l'encoche à la place.
pub fn single_instance_plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri_plugin_single_instance::init(|app, args, _cwd| {
        // Raccourci du bureau sous Wayland : ouvrir ou replier l'encoche.
        if crate::shortcut::wants_toggle(args) {
            crate::shortcut::toggle(app);
            return;
        }
        log::info!("application relancée : affichage de la fenêtre déjà ouverte");
        show(app);
    })
}

/// Applique les options d'affichage de la configuration à la fenêtre principale.
pub fn apply<R: Runtime>(app: &AppHandle<R>, settings: &WindowSettings) {
    let Some(window) = app.get_webview_window(MAIN) else {
        return;
    };
    if let Err(e) = window.set_always_on_top(settings.always_on_top) {
        log::warn!("impossible de régler « toujours au premier plan » : {e}");
    }
    if let Err(e) = window.set_fullscreen(settings.fullscreen) {
        log::warn!("impossible de régler le plein écran : {e}");
    }
}

/// Fermer la fenêtre principale (rond rouge, Alt+F4) la masque dans la zone de
/// notification au lieu de quitter : les minuteurs et notifications continuent.
/// Pour quitter, utiliser « Quitter » dans le menu de l'icône.
///
/// Déplacer la fenêtre normale peut l'ancrer à un bord de l'écran (voir `dock`).
pub fn on_window_event<R: Runtime>(window: &Window<R>, event: &WindowEvent) {
    if let WindowEvent::Moved(_) = event {
        if window.label() == MAIN {
            crate::dock::on_moved(window.app_handle());
        }
    }
    // Clic ailleurs : le panneau ouvert au clavier se replie.
    if let WindowEvent::Focused(false) = event {
        if window.label() == MAIN {
            crate::dock::on_blur(window.app_handle());
        }
    }
    if let WindowEvent::CloseRequested { api, .. } = event {
        if window.label() == MAIN {
            api.prevent_close();
            if let Err(e) = window.hide() {
                log::warn!("impossible de masquer la fenêtre : {e}");
            }
        }
    }
}

/// Affiche la fenêtre principale et lui donne le focus.
pub fn show<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn hide<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.hide();
    }
}

/// Icône dans la zone de notification, avec le menu Afficher, Masquer, Détacher
/// l'encoche (retour à la fenêtre normale) et Quitter.
/// Sous Windows, un clic gauche sur l'icône affiche la fenêtre. Sous Linux
/// (AppIndicator), l'icône ne reçoit pas les clics : tout clic ouvre le menu, qui
/// commence donc par « Afficher ».
pub fn create_tray<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "Afficher", true, None::<&str>)?;
    let hide_item = MenuItem::with_id(app, "hide", "Masquer", true, None::<&str>)?;
    let undock_item = MenuItem::with_id(app, "undock", "Détacher l'encoche", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quitter", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &hide_item, &undock_item, &quit_item])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Augmented PC Deck")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show(app),
            "hide" => hide(app),
            "undock" => {
                if let Err(e) = crate::dock::undock(app) {
                    log::error!("impossible de détacher l'encoche : {e}");
                }
                show(app);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn autostart_error(error: impl std::fmt::Display) -> AppError {
    AppError::Other(format!(
        "réglage du lancement au démarrage impossible : {error}"
    ))
}

/// Indique si l'application se lance à l'ouverture de la session.
#[tauri::command]
pub fn window_autostart_get<R: Runtime>(app: AppHandle<R>) -> AppResult<bool> {
    app.autolaunch().is_enabled().map_err(autostart_error)
}

/// Active ou désactive le lancement à l'ouverture de la session.
#[tauri::command]
pub fn window_autostart_set<R: Runtime>(app: AppHandle<R>, enabled: bool) -> AppResult<()> {
    let autolaunch = app.autolaunch();
    if enabled {
        autolaunch.enable().map_err(autostart_error)?;
    } else {
        autolaunch.disable().map_err(autostart_error)?;
    }
    log::info!(
        "lancement au démarrage : {}",
        if enabled { "activé" } else { "désactivé" }
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn launched_by_hand_shows_the_window() {
        assert!(!started_hidden(args(&["augmented-pc-deck"])));
    }

    #[test]
    fn launched_with_the_session_stays_hidden() {
        assert!(started_hidden(args(&["augmented-pc-deck", "--hidden"])));
    }

    #[test]
    fn program_name_is_not_an_argument() {
        assert!(!started_hidden(args(&["--hidden"])));
    }
}
