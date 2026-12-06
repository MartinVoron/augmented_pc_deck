//! Réseau : débit de réception et d'émission, latence vers une adresse fixe.
//!
//! Le débit vient des compteurs de la carte réseau (crate `sysinfo`) : la commande
//! renvoie les octets cumulés depuis le démarrage, l'interface en tire le débit.
//! La latence est la durée d'une connexion TCP vers une adresse fixe : pas de site
//! de test, pas de ping (qui demande des droits particuliers sous Windows).

use std::net::{SocketAddr, TcpStream};
use std::time::{Duration, Instant};

use serde::Serialize;
use sysinfo::Networks;

use crate::error::AppResult;

/// Adresse mesurée pour la latence : un résolveur DNS public, sans nom à résoudre.
const LATENCY_TARGET: &str = "1.1.1.1:443";
/// Au-delà, la connexion est considérée comme hors ligne.
const LATENCY_TIMEOUT: Duration = Duration::from_secs(2);

/// Octets reçus et émis depuis le démarrage, sans les interfaces de bouclage.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkTotals {
    pub received: u64,
    pub transmitted: u64,
}

/// L'interface de bouclage (`lo`, « Loopback Pseudo-Interface ») ne compte pas.
fn is_loopback(name: &str) -> bool {
    name == "lo" || name.to_ascii_lowercase().contains("loopback")
}

/// Lit les compteurs de toutes les cartes réseau hors bouclage.
fn read_totals() -> NetworkTotals {
    let networks = Networks::new_with_refreshed_list();
    networks.iter().filter(|(name, _)| !is_loopback(name)).fold(
        NetworkTotals {
            received: 0,
            transmitted: 0,
        },
        |total, (_, data)| NetworkTotals {
            received: total.received + data.total_received(),
            transmitted: total.transmitted + data.total_transmitted(),
        },
    )
}

/// Mesure la latence en millisecondes ; `None` si la connexion échoue ou dépasse le délai.
fn measure_latency() -> Option<f32> {
    let target: SocketAddr = LATENCY_TARGET.parse().ok()?;
    let started = Instant::now();
    TcpStream::connect_timeout(&target, LATENCY_TIMEOUT).ok()?;
    Some(started.elapsed().as_secs_f32() * 1000.0)
}

/// Compteurs réseau cumulés. L'interface les lit chaque seconde.
#[tauri::command]
pub async fn network_totals() -> AppResult<NetworkTotals> {
    Ok(tauri::async_runtime::spawn_blocking(read_totals)
        .await
        .unwrap_or(NetworkTotals {
            received: 0,
            transmitted: 0,
        }))
}

/// Latence vers l'adresse de test. Hors du fil principal : la connexion peut attendre.
#[tauri::command]
pub async fn network_latency() -> AppResult<Option<f32>> {
    Ok(tauri::async_runtime::spawn_blocking(measure_latency)
        .await
        .ok()
        .flatten())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skips_loopback_interfaces() {
        assert!(is_loopback("lo"));
        assert!(is_loopback("Loopback Pseudo-Interface 1"));
        assert!(!is_loopback("eth0"));
        assert!(!is_loopback("Wi-Fi"));
    }

    #[test]
    fn target_is_a_fixed_socket_address() {
        assert!(LATENCY_TARGET.parse::<SocketAddr>().is_ok());
    }
}
