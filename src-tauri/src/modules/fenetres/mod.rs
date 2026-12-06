//! Fenêtres : ranger la fenêtre active sur une moitié ou un quart de l'écran.
//!
//! Cliquer sur la tuile active le tableau de bord lui-même : la fenêtre à ranger est
//! donc la dernière fenêtre active hors de l'application, retenue en arrière-plan
//! (Windows seulement). Sous Linux, Wayland ne laisse pas placer les fenêtres des
//! autres applications : la commande le signale.

#![cfg_attr(not(windows), allow(dead_code))]

use serde::Deserialize;

use crate::error::AppResult;

/// Où ranger la fenêtre : une moitié (gauche, droite, haut, bas) ou un quart.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SnapPosition {
    Left,
    Right,
    Top,
    Bottom,
    TopLeft,
    TopRight,
    BottomLeft,
    BottomRight,
}

/// Moitié d'un axe : le début (gauche ou haut) ou la fin (droite ou bas).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Side {
    Start,
    End,
}

impl SnapPosition {
    /// Moitié horizontale occupée ; `None` quand la fenêtre prend toute la largeur.
    fn horizontal(self) -> Option<Side> {
        match self {
            Self::Left | Self::TopLeft | Self::BottomLeft => Some(Side::Start),
            Self::Right | Self::TopRight | Self::BottomRight => Some(Side::End),
            Self::Top | Self::Bottom => None,
        }
    }

    /// Moitié verticale occupée ; `None` quand la fenêtre prend toute la hauteur.
    fn vertical(self) -> Option<Side> {
        match self {
            Self::Top | Self::TopLeft | Self::TopRight => Some(Side::Start),
            Self::Bottom | Self::BottomLeft | Self::BottomRight => Some(Side::End),
            Self::Left | Self::Right => None,
        }
    }
}

/// Rectangle en pixels, coin haut gauche compris.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// Rectangle occupé par une position dans la zone de travail `work`.
/// Une largeur ou une hauteur impaire donne le pixel en trop à la moitié de droite ou du bas,
/// pour ne laisser aucun trou entre deux fenêtres rangées.
pub fn snap_rect(work: Rect, position: SnapPosition) -> Rect {
    let half_width = work.width / 2;
    let half_height = work.height / 2;
    let (x, width) = match position.horizontal() {
        None => (work.x, work.width),
        Some(Side::Start) => (work.x, half_width),
        Some(Side::End) => (work.x + half_width, work.width - half_width),
    };
    let (y, height) = match position.vertical() {
        None => (work.y, work.height),
        Some(Side::Start) => (work.y, half_height),
        Some(Side::End) => (work.y + half_height, work.height - half_height),
    };
    Rect {
        x,
        y,
        width,
        height,
    }
}

/// Range la fenêtre active (la dernière hors du tableau de bord) à la position donnée.
#[tauri::command]
pub fn fenetres_snap(position: SnapPosition) -> AppResult<()> {
    platform::snap(position)
}

/// Démarre le suivi de la fenêtre active (Windows). Sans effet ailleurs.
pub fn start() {
    platform::start_tracking();
}

#[cfg(windows)]
mod platform {
    use std::ffi::c_void;
    use std::sync::atomic::{AtomicIsize, Ordering};
    use std::time::Duration;

    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::System::Threading::GetCurrentProcessId;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetForegroundWindow, GetWindowRect, GetWindowThreadProcessId, IsIconic,
        IsWindowVisible, IsZoomed, SetWindowPos, ShowWindow, SWP_NOZORDER, SW_RESTORE,
    };

    use super::{snap_rect, Rect, SnapPosition};
    use crate::error::{AppError, AppResult};

    /// Dernière fenêtre active hors de l'application (0 : aucune encore).
    static LAST_EXTERNAL: AtomicIsize = AtomicIsize::new(0);

    /// Classes de fenêtres du bureau et de la barre des tâches : jamais rangées.
    const SHELL_CLASSES: [&str; 3] = ["Progman", "WorkerW", "Shell_TrayWnd"];

    pub fn start_tracking() {
        std::thread::spawn(|| loop {
            remember_foreground();
            std::thread::sleep(Duration::from_millis(250));
        });
    }

    fn remember_foreground() {
        let hwnd = unsafe { GetForegroundWindow() };
        if !hwnd.0.is_null() && !is_own_window(hwnd) && is_placeable(hwnd) {
            LAST_EXTERNAL.store(hwnd.0 as isize, Ordering::Relaxed);
        }
    }

    fn is_own_window(hwnd: HWND) -> bool {
        let mut pid = 0u32;
        unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid as *mut u32)) };
        pid == unsafe { GetCurrentProcessId() }
    }

    fn is_placeable(hwnd: HWND) -> bool {
        if !unsafe { IsWindowVisible(hwnd) }.as_bool() {
            return false;
        }
        let mut buffer = [0u16; 64];
        let length = unsafe { GetClassNameW(hwnd, &mut buffer) };
        let class = String::from_utf16_lossy(&buffer[..length.max(0) as usize]);
        !SHELL_CLASSES.contains(&class.as_str())
    }

    pub fn snap(position: SnapPosition) -> AppResult<()> {
        let raw = LAST_EXTERNAL.load(Ordering::Relaxed);
        if raw == 0 {
            return Err(AppError::Other(
                "Aucune fenêtre à ranger : activez d'abord la fenêtre, puis revenez au tableau de bord."
                    .into(),
            ));
        }
        let hwnd = HWND(raw as *mut c_void);
        if !is_placeable(hwnd) {
            return Err(AppError::Other(
                "La fenêtre à ranger n'est plus ouverte.".into(),
            ));
        }
        let work = work_area(hwnd)?;
        let target = snap_rect(work, position);
        unsafe {
            if IsIconic(hwnd).as_bool() || IsZoomed(hwnd).as_bool() {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
        }
        // Windows garde une bordure invisible autour de la fenêtre : on la compense
        // pour que le contenu, et non le cadre, tombe pile sur la zone visée.
        let (outer, frame) = (window_rect(hwnd)?, frame_rect(hwnd));
        let left = frame.left - outer.left;
        let top = frame.top - outer.top;
        let right = outer.right - frame.right;
        let bottom = outer.bottom - frame.bottom;
        unsafe {
            SetWindowPos(
                hwnd,
                None,
                target.x - left,
                target.y - top,
                target.width + left + right,
                target.height + top + bottom,
                SWP_NOZORDER,
            )
        }
        .map_err(|error| AppError::PermissionDenied(format!("placer la fenêtre ({error})")))
    }

    fn work_area(hwnd: HWND) -> AppResult<Rect> {
        let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST) };
        let mut info = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            rcMonitor: RECT::default(),
            rcWork: RECT::default(),
            dwFlags: 0,
        };
        if !unsafe { GetMonitorInfoW(monitor, &mut info) }.as_bool() {
            return Err(AppError::Other(
                "L'écran de la fenêtre est introuvable.".into(),
            ));
        }
        let work = info.rcWork;
        Ok(Rect {
            x: work.left,
            y: work.top,
            width: work.right - work.left,
            height: work.bottom - work.top,
        })
    }

    fn window_rect(hwnd: HWND) -> AppResult<RECT> {
        let mut rect = RECT::default();
        unsafe { GetWindowRect(hwnd, &mut rect) }
            .map_err(|error| AppError::Other(format!("La fenêtre est illisible ({error}).")))?;
        Ok(rect)
    }

    /// Cadre visible de la fenêtre ; sans lui, le cadre de Windows (bordures comprises).
    fn frame_rect(hwnd: HWND) -> RECT {
        let mut frame = RECT::default();
        let size = std::mem::size_of::<RECT>() as u32;
        let read = unsafe {
            DwmGetWindowAttribute(
                hwnd,
                DWMWA_EXTENDED_FRAME_BOUNDS,
                &mut frame as *mut RECT as *mut c_void,
                size,
            )
        };
        match read {
            Ok(()) => frame,
            Err(_) => window_rect(hwnd).unwrap_or_default(),
        }
    }
}

#[cfg(not(windows))]
mod platform {
    use super::SnapPosition;
    use crate::error::{AppError, AppResult};

    pub fn start_tracking() {}

    pub fn snap(_position: SnapPosition) -> AppResult<()> {
        Err(AppError::Other(
            "Le rangement des fenêtres n'est pas disponible sous Linux pour le moment : Wayland ne laisse pas placer les fenêtres des autres applications.".into(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const WORK: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1080,
    };

    #[test]
    fn halves_take_one_side_and_full_other_axis() {
        assert_eq!(
            snap_rect(WORK, SnapPosition::Left),
            Rect {
                x: 0,
                y: 0,
                width: 960,
                height: 1080
            }
        );
        assert_eq!(
            snap_rect(WORK, SnapPosition::Right),
            Rect {
                x: 960,
                y: 0,
                width: 960,
                height: 1080
            }
        );
        assert_eq!(
            snap_rect(WORK, SnapPosition::Top),
            Rect {
                x: 0,
                y: 0,
                width: 1920,
                height: 540
            }
        );
        assert_eq!(
            snap_rect(WORK, SnapPosition::Bottom),
            Rect {
                x: 0,
                y: 540,
                width: 1920,
                height: 540
            }
        );
    }

    #[test]
    fn quarters_sit_in_the_matching_corner() {
        assert_eq!(
            snap_rect(WORK, SnapPosition::TopLeft),
            Rect {
                x: 0,
                y: 0,
                width: 960,
                height: 540
            }
        );
        assert_eq!(
            snap_rect(WORK, SnapPosition::TopRight),
            Rect {
                x: 960,
                y: 0,
                width: 960,
                height: 540
            }
        );
        assert_eq!(
            snap_rect(WORK, SnapPosition::BottomLeft),
            Rect {
                x: 0,
                y: 540,
                width: 960,
                height: 540
            }
        );
        assert_eq!(
            snap_rect(WORK, SnapPosition::BottomRight),
            Rect {
                x: 960,
                y: 540,
                width: 960,
                height: 540
            }
        );
    }

    #[test]
    fn work_area_offset_is_kept() {
        let work = Rect {
            x: 0,
            y: 40,
            width: 1920,
            height: 1000,
        };
        assert_eq!(
            snap_rect(work, SnapPosition::BottomRight),
            Rect {
                x: 960,
                y: 540,
                width: 960,
                height: 500
            }
        );
    }

    #[test]
    fn odd_sizes_leave_no_gap() {
        let work = Rect {
            x: 0,
            y: 0,
            width: 1921,
            height: 1081,
        };
        let left = snap_rect(work, SnapPosition::Left);
        let right = snap_rect(work, SnapPosition::Right);
        assert_eq!(left.width + right.width, work.width);
        assert_eq!(right.x, left.x + left.width);
        let bottom = snap_rect(work, SnapPosition::BottomLeft);
        let top = snap_rect(work, SnapPosition::TopLeft);
        assert_eq!(top.height + bottom.height, work.height);
    }

    #[test]
    fn positions_read_from_camel_case() {
        let position: SnapPosition = serde_json::from_str("\"bottomRight\"").unwrap();
        assert_eq!(position, SnapPosition::BottomRight);
    }
}
