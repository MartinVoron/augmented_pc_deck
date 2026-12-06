//! Lanceur de scripts : lancer un script ou une commande perso d'un bouton de tuile.
//!
//! - Le programme est lancé directement, sans shell : aucun caractère spécial
//!   (`&`, `|`, `;`, `%VAR%`…) n'est interprété. Les arguments sont découpés comme
//!   ceux du lanceur (voir [`crate::modules::launcher::split_args`]).
//! - Une commande sans chemin (`git`, `npm`) est cherchée dans le PATH.
//! - Rien ne se lance sans un clic de l'utilisateur : la commande n'est jamais
//!   exécutée au chargement de la configuration.

use std::path::PathBuf;

use crate::error::{AppError, AppResult};
use crate::modules::launcher::{spawn, split_args};

/// Lance `program` avec ses arguments, depuis `dir` s'il est donné.
#[tauri::command]
pub fn scripts_run(program: String, args: Option<String>, dir: Option<String>) -> AppResult<()> {
    let program = program.trim();
    if program.is_empty() {
        return Err(AppError::InvalidInput(
            "la commande du script est vide".into(),
        ));
    }
    log::info!("lancement du script « {program} »");
    let args = split_args(args.as_deref().unwrap_or_default());
    let dir = dir.map(PathBuf::from);
    spawn(program, &PathBuf::from(program), args, dir.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuse_une_commande_vide() {
        let err = scripts_run("  ".into(), None, None).unwrap_err();
        assert!(matches!(err, AppError::InvalidInput(_)));
    }

    #[test]
    fn signale_un_programme_introuvable() {
        let err = scripts_run("programme-qui-n-existe-pas-xyz".into(), None, None).unwrap_err();
        assert!(matches!(err, AppError::NotFound(_)));
    }
}
