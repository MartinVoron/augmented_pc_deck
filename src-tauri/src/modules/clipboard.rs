//! Presse-papiers : historique des derniers textes copiés.
//!
//! Un fil en arrière-plan surveille le presse-papiers, même fenêtre masquée, et garde
//! les textes en mémoire (jamais sur le disque). Une commande renvoie l'historique ;
//! une autre recopie une entrée dans le presse-papiers.

use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use arboard::Clipboard;
use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::error::{AppError, AppResult};

/// Nombre maximal d'entrées gardées ; la plus ancienne part en premier.
const MAX_ENTRIES: usize = 50;
/// Taille maximale d'une entrée, en caractères : au-delà, le texte est tronqué.
const MAX_ENTRY_CHARS: usize = 10_000;
/// Intervalle de lecture du presse-papiers.
const WATCH_INTERVAL: Duration = Duration::from_millis(800);

/// Un texte copié, avec l'heure de la copie (millisecondes depuis 1970).
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ClipEntry {
    pub text: String,
    pub copied_at: u64,
}

/// Historique partagé entre le fil de surveillance et les commandes.
#[derive(Default)]
pub struct ClipboardState {
    entries: Arc<Mutex<Vec<ClipEntry>>>,
    clipboard: Arc<Mutex<Option<Clipboard>>>,
}

/// Ajoute `text` en tête de l'historique. Un texte vide ou identique à l'entrée la plus
/// récente est ignoré ; un texte trop long est tronqué à `MAX_ENTRY_CHARS` caractères.
/// L'historique ne dépasse jamais `MAX_ENTRIES`. Renvoie `true` si l'historique a changé.
pub fn push(entries: &mut Vec<ClipEntry>, text: &str, copied_at: u64) -> bool {
    let text: String = text.chars().take(MAX_ENTRY_CHARS).collect();
    if text.trim().is_empty() || entries.first().is_some_and(|e| e.text == text) {
        return false;
    }
    entries.insert(0, ClipEntry { text, copied_at });
    entries.truncate(MAX_ENTRIES);
    true
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Garde le presse-papiers ouvert (créé au premier besoin) et y applique `action`.
fn with_clipboard<T>(
    slot: &Mutex<Option<Clipboard>>,
    action: impl FnOnce(&mut Clipboard) -> Result<T, arboard::Error>,
) -> Result<T, arboard::Error> {
    let mut guard = slot.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    if guard.is_none() {
        *guard = Some(Clipboard::new()?);
    }
    action(guard.as_mut().expect("presse-papiers initialisé ci-dessus"))
}

/// Lance la surveillance du presse-papiers dans un fil à part.
pub fn start(app: &AppHandle) {
    let state = app.state::<ClipboardState>();
    let entries = state.entries.clone();
    let clipboard = state.clipboard.clone();
    thread::spawn(move || loop {
        thread::sleep(WATCH_INTERVAL);
        // Un presse-papiers indisponible (session sans affichage, image seule…) est ignoré.
        if let Ok(text) = with_clipboard(&clipboard, |c| c.get_text()) {
            if let Ok(mut history) = entries.lock() {
                push(&mut history, &text, now_ms());
            }
        }
    });
}

/// Renvoie l'historique, du plus récent au plus ancien.
#[tauri::command]
pub fn clipboard_history(state: tauri::State<ClipboardState>) -> AppResult<Vec<ClipEntry>> {
    let history = state
        .entries
        .lock()
        .map_err(|_| AppError::Other("historique du presse-papiers inaccessible".into()))?;
    Ok(history.clone())
}

/// Recopie un texte de l'historique dans le presse-papiers.
#[tauri::command]
pub fn clipboard_copy(state: tauri::State<ClipboardState>, text: String) -> AppResult<()> {
    if text.is_empty() {
        return Err(AppError::InvalidInput("texte vide".into()));
    }
    with_clipboard(&state.clipboard, |c| c.set_text(text))
        .map_err(|e| AppError::PermissionDenied(format!("presse-papiers ({e})")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn push_ajoute_en_tete() {
        let mut h = Vec::new();
        assert!(push(&mut h, "a", 1));
        assert!(push(&mut h, "b", 2));
        assert_eq!(h[0].text, "b");
        assert_eq!(h[1].text, "a");
    }

    #[test]
    fn push_ignore_vide_et_doublon_consecutif() {
        let mut h = Vec::new();
        assert!(!push(&mut h, "  ", 1));
        assert!(push(&mut h, "a", 1));
        assert!(!push(&mut h, "a", 2));
        assert_eq!(h.len(), 1);
    }

    #[test]
    fn push_garde_un_doublon_plus_ancien() {
        let mut h = Vec::new();
        push(&mut h, "a", 1);
        push(&mut h, "b", 2);
        assert!(push(&mut h, "a", 3));
        assert_eq!(h.len(), 3);
    }

    #[test]
    fn push_tronque_un_texte_trop_long() {
        let mut h = Vec::new();
        let long = "a".repeat(MAX_ENTRY_CHARS + 500);
        push(&mut h, &long, 1);
        assert_eq!(h[0].text.chars().count(), MAX_ENTRY_CHARS);
    }

    #[test]
    fn push_borne_la_taille() {
        let mut h = Vec::new();
        for i in 0..(MAX_ENTRIES + 10) {
            push(&mut h, &format!("texte {i}"), i as u64);
        }
        assert_eq!(h.len(), MAX_ENTRIES);
        assert_eq!(h[0].text, format!("texte {}", MAX_ENTRIES + 9));
    }
}
