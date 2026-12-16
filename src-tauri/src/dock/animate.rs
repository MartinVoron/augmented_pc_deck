//! Animation de la fenêtre entre sa place normale et l'encoche : un ressort
//! calculé d'avance, appliqué image par image dans un fil à part.

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use tauri::{LogicalSize, Runtime, WebviewWindow};

use super::{set_rect, Rect};

/// Durée de l'ouverture (de l'encoche à l'application), en millisecondes.
pub const DURATION_MS: u64 = 1700;
/// Durée du glissement de la fermeture : la fin du ressort ne se voit plus, on la coupe
/// pour que la page ne reste pas collée au bord avant de se replier.
pub const CLOSE_MS: u64 = 1000;
/// Intervalle entre deux images, en millisecondes (environ 60 images par seconde).
const FRAME_MS: u64 = 16;
/// Pulsation du ressort de l'ouverture, en radians par seconde ; la fermeture, plus courte,
/// a une pulsation plus grande (voir `omega_for`).
const OMEGA: f64 = 7.1;
/// Produit pulsation × durée de la fermeture : le ressort est alors à moins d'un pixel du but.
const CLOSE_SETTLE: f64 = 9.2;
/// Repli sans rebond ; retour avec un léger rebond.
const ZETA_CLOSE: f64 = 1.0;
const ZETA_OPEN: f64 = 0.72;

/// Numéro de la dernière animation lancée : une animation plus récente arrête l'ancienne.
static CURRENT: AtomicU64 = AtomicU64::new(0);
/// Mouvement réduit demandé par le système (réglé par l'interface, voir `set_reduced`).
static REDUCED: AtomicBool = AtomicBool::new(false);

/// Indique si l'interface demande un mouvement réduit : la fenêtre saute alors d'une place à l'autre.
pub fn set_reduced(reduced: bool) {
    REDUCED.store(reduced, Ordering::SeqCst);
}

/// Réponse indicielle d'un ressort amorti, de 0 à 1 au bout de `t` secondes.
fn spring(zeta: f64, omega: f64, t: f64) -> f64 {
    if zeta >= 1.0 {
        1.0 - (1.0 + omega * t) * (-omega * t).exp()
    } else {
        let wd = omega * (1.0 - zeta * zeta).sqrt();
        let decay = (-zeta * omega * t).exp();
        1.0 - decay * ((wd * t).cos() + zeta * omega / wd * (wd * t).sin())
    }
}

/// Pulsation du ressort pour une animation de `duration_ms` : celle de l'ouverture, ou une
/// pulsation plus grande pour la fermeture, plus courte.
fn omega_for(duration_ms: u64) -> f64 {
    if duration_ms >= DURATION_MS {
        OMEGA
    } else {
        CLOSE_SETTLE * 1000.0 / duration_ms as f64
    }
}

fn lerp(from: f64, to: f64, p: f64) -> f64 {
    from + (to - from) * p
}

/// Rectangles intermédiaires de `from` à `to` ; le dernier est exactement `to`.
pub fn frames(from: Rect, to: Rect, opening: bool, duration_ms: u64) -> Vec<Rect> {
    let zeta = if opening { ZETA_OPEN } else { ZETA_CLOSE };
    let steps = duration_ms / FRAME_MS;
    let omega = omega_for(duration_ms);
    (1..=steps)
        .map(|i| {
            if i == steps {
                return to;
            }
            let p = spring(zeta, omega, (i * FRAME_MS) as f64 / 1000.0);
            let mix = |a: f64, b: f64| lerp(a, b, p).round();
            Rect {
                x: mix(f64::from(from.x), f64::from(to.x)) as i32,
                y: mix(f64::from(from.y), f64::from(to.y)) as i32,
                width: mix(f64::from(from.width), f64::from(to.width)).max(1.0) as u32,
                height: mix(f64::from(from.height), f64::from(to.height)).max(1.0) as u32,
            }
        })
        .collect()
}

/// Arrête l'animation en cours, s'il y en a une.
pub fn cancel() {
    CURRENT.fetch_add(1, Ordering::SeqCst);
}

/// Anime la fenêtre de `from` à `to` dans un fil à part. `min_size` (taille logique)
/// n'est appliquée qu'à la fin : une taille minimale posée avant ferait grandir
/// l'encoche d'un coup.
///
/// Renvoie le fil de l'animation, à attendre pour savoir quand la fenêtre est en place ;
/// `None` quand elle a déjà sauté à sa place (mouvement réduit).
pub fn start<R: Runtime>(
    window: &WebviewWindow<R>,
    from: Rect,
    to: Rect,
    opening: bool,
    duration_ms: u64,
    min_size: Option<(f64, f64)>,
) -> Option<JoinHandle<bool>> {
    let id = CURRENT.fetch_add(1, Ordering::SeqCst) + 1;
    if REDUCED.load(Ordering::SeqCst) {
        set_rect(window, to);
        if let Some((width, height)) = min_size {
            let _ = window.set_min_size(Some(LogicalSize::new(width, height)));
        }
        return None;
    }
    let window = window.clone();
    let images = frames(from, to, opening, duration_ms);
    Some(thread::spawn(move || {
        let mut finished = true;
        for rect in images {
            thread::sleep(Duration::from_millis(FRAME_MS));
            if CURRENT.load(Ordering::SeqCst) != id {
                finished = false;
                break;
            }
            set_rect(&window, rect);
        }
        if let (true, Some((width, height))) = (finished, min_size) {
            let _ = window.set_min_size(Some(LogicalSize::new(width, height)));
        }
        finished
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOTCH: Rect = Rect {
        x: 0,
        y: 400,
        width: 32,
        height: 280,
    };
    const WINDOW: Rect = Rect {
        x: 450,
        y: 100,
        width: 1024,
        height: 640,
    };

    #[test]
    fn spring_starts_at_zero_and_settles_on_one() {
        for zeta in [ZETA_CLOSE, ZETA_OPEN] {
            assert!(spring(zeta, OMEGA, 0.0).abs() < 1e-9);
            assert!((spring(zeta, OMEGA, DURATION_MS as f64 / 1000.0) - 1.0).abs() < 1e-3);
            let close = omega_for(CLOSE_MS);
            assert!((spring(zeta, close, CLOSE_MS as f64 / 1000.0) - 1.0).abs() < 1e-2);
        }
    }

    #[test]
    fn closing_never_overshoots_and_opening_does() {
        let close =
            (1..=DURATION_MS).map(|ms| spring(ZETA_CLOSE, OMEGA, f64::from(ms as u32) / 1000.0));
        assert!(close.clone().all(|p| p <= 1.0 + 1e-9));
        let open_peak = (1..=DURATION_MS)
            .map(|ms| spring(ZETA_OPEN, OMEGA, f64::from(ms as u32) / 1000.0))
            .fold(0.0, f64::max);
        assert!(open_peak > 1.0);
    }

    #[test]
    fn frames_go_from_window_to_notch_and_end_exactly_on_the_target() {
        let images = frames(WINDOW, NOTCH, false, CLOSE_MS);
        assert_eq!(images.len() as u64, CLOSE_MS / FRAME_MS);
        assert_eq!(images.last(), Some(&NOTCH));
        assert!(images[0].width < WINDOW.width && images[0].width > NOTCH.width);
    }

    #[test]
    fn frames_never_collapse_to_an_empty_size() {
        let images = frames(NOTCH, WINDOW, true, DURATION_MS);
        assert!(images.iter().all(|r| r.width >= 1 && r.height >= 1));
    }
}
