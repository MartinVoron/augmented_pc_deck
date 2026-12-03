//! Graphiques : usage du processeur graphique (GPU), en temps réel.
//!
//! Le processeur, la mémoire et les disques viennent du module `processes` (même
//! collecte). `sysinfo` ne donne pas le GPU : on interroge `nvidia-smi`, fourni avec
//! les pilotes NVIDIA sous Windows et Linux. Sans GPU NVIDIA, la commande renvoie `None`
//! et l'interface l'affiche comme indisponible.

use serde::Serialize;

use crate::error::AppResult;

/// Usage du GPU.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GpuUsage {
    pub name: String,
    /// Usage du GPU, en pourcentage (0 à 100). `None` si le pilote ne le donne pas.
    pub usage: Option<f32>,
    /// Mémoire vidéo utilisée et totale, en octets.
    pub memory_used: Option<u64>,
    pub memory_total: Option<u64>,
}

const MIB: u64 = 1024 * 1024;

/// Lit la première ligne de `nvidia-smi --format=csv,noheader,nounits` :
/// `nom, usage (%), mémoire utilisée (Mio), mémoire totale (Mio)`.
fn parse_nvidia_smi(output: &str) -> Option<GpuUsage> {
    let line = output.lines().next()?;
    let fields: Vec<&str> = line.split(',').map(str::trim).collect();
    if fields.len() != 4 || fields[0].is_empty() {
        return None;
    }
    // Une valeur illisible (« [N/A] ») devient une mesure indisponible.
    let mib = |raw: &str| raw.parse::<u64>().ok().map(|v| v * MIB);
    Some(GpuUsage {
        name: fields[0].to_string(),
        usage: fields[1].parse::<f32>().ok().map(|v| v.clamp(0.0, 100.0)),
        memory_used: mib(fields[2]),
        memory_total: mib(fields[3]),
    })
}

/// Interroge `nvidia-smi` ; `None` si l'outil est absent ou échoue.
fn query_gpu() -> Option<GpuUsage> {
    let mut command = std::process::Command::new("nvidia-smi");
    command.args([
        "--query-gpu=name,utilization.gpu,memory.used,memory.total",
        "--format=csv,noheader,nounits",
    ]);
    // Sous Windows, pas de fenêtre de console qui clignote à chaque mesure.
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let output = command.output().ok()?;
    if !output.status.success() {
        return None;
    }
    parse_nvidia_smi(&String::from_utf8_lossy(&output.stdout))
}

/// Mesure le GPU. L'interface l'appelle chaque seconde : la commande s'exécute hors
/// du fil principal, car lancer `nvidia-smi` prend quelques dizaines de millisecondes.
#[tauri::command]
pub async fn graphs_gpu() -> AppResult<Option<GpuUsage>> {
    Ok(tauri::async_runtime::spawn_blocking(query_gpu)
        .await
        .ok()
        .flatten())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_nvidia_line() {
        let gpu = parse_nvidia_smi("NVIDIA GeForce RTX 3060, 45, 2048, 12288\n").unwrap();
        assert_eq!(gpu.name, "NVIDIA GeForce RTX 3060");
        assert_eq!(gpu.usage, Some(45.0));
        assert_eq!(gpu.memory_used, Some(2048 * MIB));
        assert_eq!(gpu.memory_total, Some(12288 * MIB));
    }

    #[test]
    fn keeps_unknown_values_as_missing() {
        let gpu = parse_nvidia_smi("Pilote X, [N/A], 512, [N/A]").unwrap();
        assert_eq!(gpu.usage, None);
        assert_eq!(gpu.memory_used, Some(512 * MIB));
        assert_eq!(gpu.memory_total, None);
    }

    #[test]
    fn rejects_unexpected_output() {
        assert_eq!(parse_nvidia_smi(""), None);
        assert_eq!(parse_nvidia_smi("n'importe quoi"), None);
    }
}
