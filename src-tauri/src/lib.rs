pub mod display;
pub mod dock;
pub mod error;
pub mod http;
#[cfg(target_os = "linux")]
pub mod layer;
pub mod logging;
pub mod modules;
pub mod notifications;
pub mod shortcut;
pub mod tokens;
pub mod window;

use modules::calendar::{self, CalendarState};
use modules::claude::{self, ClaudeState};
use modules::clipboard::{self, ClipboardState};
use modules::gmail::{self, GmailState};
use modules::music::{self, MusicState};
use modules::processes::{self, ProcessMonitor};
use modules::timers::{self, Timers};
use modules::{
    alerts, api, app, bourse, fenetres, github, graphs, launcher, network, rss, scripts, settings,
    trello, weather,
};
use notifications::NotificationSettings;
use tokens::TokenStore;

/// Point d'entrée de l'application, appelé par `main.rs`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    logging::log_panics();
    // Avant GTK : en session Wayland, choisir comment l'encoche se colle au bord.
    let backend = display::setup();
    let builder = tauri::Builder::default()
        // En premier : une deuxième copie s'arrête avant d'ouvrir quoi que ce soit.
        .plugin(window::single_instance_plugin())
        .plugin(logging::plugin())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(window::state_plugin())
        .plugin(window::autostart_plugin());
    // Sous Wayland, pas de raccourci global : le bureau lance `--toggle-notch`.
    let builder = if shortcut::supported() {
        builder.plugin(shortcut::plugin())
    } else {
        builder
    };
    builder
        .manage(dock::DockState::default())
        .manage(shortcut::ShortcutState::default())
        .manage(NotificationSettings::default())
        .manage(TokenStore::system())
        .manage(ProcessMonitor::default())
        .manage(Timers::default())
        .manage(MusicState::default())
        .manage(GmailState::default())
        .manage(CalendarState::default())
        .manage(ClaudeState::default())
        .manage(ClipboardState::default())
        .on_window_event(window::on_window_event)
        .invoke_handler(tauri::generate_handler![
            app::app_version,
            notifications::notifications_send,
            settings::settings_get,
            settings::settings_update,
            settings::background::appearance_background_import,
            settings::background::appearance_background_path,
            settings::background::appearance_background_read,
            settings::background::appearance_background_remove,
            settings::background::appearance_background_store,
            settings::presets::appearance_preset_read,
            settings::presets::appearance_preset_write,
            window::window_autostart_get,
            dock::dock_status,
            dock::dock_hold,
            dock::dock_reduce_motion,
            dock::dock_set_panel,
            dock::dock_set_notch,
            dock::dock_pointer,
            dock::dock_collapse,
            window::window_autostart_set,
            shortcut::shortcut_status,
            launcher::launcher_launch,
            launcher::launcher_icon,
            launcher::launcher_read_image,
            scripts::scripts_run,
            processes::processes_usage,
            processes::processes_list,
            processes::processes_kill,
            fenetres::fenetres_snap,
            graphs::graphs_gpu,
            network::network_totals,
            network::network_latency,
            timers::timers_list,
            timers::timers_start,
            timers::timers_pause,
            timers::timers_reset,
            music::music_now_playing,
            music::music_control,
            github::github_connect,
            github::github_account,
            github::github_disconnect,
            github::github_activity,
            trello::trello_connect,
            trello::trello_account,
            trello::trello_disconnect,
            trello::trello_cards,
            gmail::gmail_connect,
            gmail::gmail_account,
            gmail::gmail_disconnect,
            gmail::gmail_unread,
            calendar::calendar_connect,
            calendar::calendar_account,
            calendar::calendar_disconnect,
            calendar::calendar_agenda,
            claude::claude_status,
            claude::claude_install_hook,
            claude::claude_regenerate_token,
            claude::claude_events,
            claude::claude_clear,
            bourse::bourse_quotes,
            weather::weather_forecast,
            weather::weather_search,
            rss::rss_fetch,
            api::api_fetch,
            clipboard::clipboard_history,
            clipboard::clipboard_copy,
        ])
        .setup(move |app| {
            log::info!("démarrage de la version {}", env!("CARGO_PKG_VERSION"));
            if !display::summary().is_empty() {
                log::info!("affichage : {}", display::summary());
            }
            match backend {
                display::Backend::Wayland => {
                    log::info!("session Wayland : encoche par le layer shell");
                }
                display::Backend::Xwayland => log::info!(
                    "session Wayland : affichage par XWayland (GDK_BACKEND=x11) pour l'encoche"
                ),
                display::Backend::Default => {}
            }
            settings::init(app.handle())?;
            // La fenêtre est créée masquée (tauri.conf.json) : sous Wayland, l'encoche
            // doit se coller au bord avant d'être affichée. Lancée avec la session,
            // l'application reste dans la zone de notification (l'encoche, elle, s'affiche).
            if !dock::shows_itself(app.handle()) {
                if window::started_hidden(std::env::args()) {
                    log::info!("lancée avec la session : fenêtre masquée");
                } else {
                    window::show(app.handle());
                }
            }
            window::refresh_autostart(app.handle());
            window::create_tray(app.handle())?;
            claude::start(app.handle());
            clipboard::start(app.handle());
            alerts::start(app.handle());
            fenetres::start();
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("impossible de démarrer l'application")
        .run(|app, event| {
            // Fermer la seule fenêtre quitte l'application, sauf pendant son
            // remplacement (encoche sous Wayland). « Quitter » donne un code et
            // n'est pas bloqué.
            if let tauri::RunEvent::ExitRequested {
                code: None, api, ..
            } = event
            {
                if dock::recreating(app) {
                    api.prevent_exit();
                }
            }
        });
}
