//! Machine du placement de l'encoche : vérifie que le bureau a mis la fenêtre ancrée
//! là où elle doit être, la replace, et abandonne l'ancrage s'il refuse ; décide
//! aussi où rendre la fenêtre normale pour qu'elle reste visible. Sans toucher à la
//! fenêtre (voir `docs/adr/0002-machine-pure-de-l-encoche.md`).

use tauri::PhysicalPosition;

use super::{move_inside, Placed, Placement, Rect, Restore};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Event {
    /// Tic du suivi, `elapsed_ms` après le précédent.
    Tick {
        elapsed_ms: u64,
        /// Session Wayland native : le layer shell tient la position, elle n'est
        /// pas connue de l'application.
        native_wayland: bool,
        /// Position réelle de la fenêtre.
        actual: Option<Rect>,
        /// Position voulue.
        target: Option<Rect>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Order {
    Nothing,
    /// Replacer la fenêtre à ce rectangle.
    Place(Rect),
    /// Le bureau refuse de placer l'encoche contre le bord : revenir en fenêtre
    /// normale et arrêter le suivi.
    Refuse,
}

/// Placement de la fenêtre ancrée, pour un ancrage.
#[derive(Debug, Default)]
pub struct PlacementMachine {
    placement: Placement,
}

impl PlacementMachine {
    pub fn handle(&mut self, event: Event) -> Order {
        let Event::Tick {
            elapsed_ms,
            native_wayland,
            actual,
            target,
        } = event;
        // Sous Wayland, la position n'est pas connue : le layer shell la tient.
        if native_wayland {
            return Order::Nothing;
        }
        let (Some(actual), Some(target)) = (actual, target) else {
            return Order::Nothing;
        };
        match self.placement.check(actual, target, elapsed_ms) {
            Placed::Fine => Order::Nothing,
            Placed::Retry => Order::Place(target),
            // Une encoche hors du bord ne s'ouvrirait pas au survol et cacherait
            // l'application : on revient à la normale.
            Placed::Refused => Order::Refuse,
        }
    }
}

/// Taille et position où rendre la fenêtre normale : celles d'avant l'ancrage si
/// elles tiennent dans la zone de travail d'un des écrans `works`, sinon ramenées
/// dans la zone `screen` de l'écran où l'encoche était ancrée.
pub fn visible(restore: Restore, works: &[Rect], screen: Option<Rect>) -> Restore {
    let rect = Rect {
        x: restore.position.x,
        y: restore.position.y,
        width: restore.size.width,
        height: restore.size.height,
    };
    if works.iter().any(|work| work.holds(rect)) {
        return restore;
    }
    let Some(work) = screen else {
        return restore;
    };
    let moved = move_inside(work, rect);
    Restore {
        position: PhysicalPosition::new(moved.x, moved.y),
        ..restore
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::settings::config::DockEdge;
    use tauri::PhysicalSize;

    const SCREEN: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1040,
    };
    const TICK: u64 = 40;

    fn tick(actual: Rect, target: Rect) -> Event {
        Event::Tick {
            elapsed_ms: TICK,
            native_wayland: false,
            actual: Some(actual),
            target: Some(target),
        }
    }

    #[test]
    fn a_misplaced_notch_is_placed_again_then_the_dock_is_refused() {
        let target = super::super::fit(SCREEN, DockEdge::Left, 32, 180);
        let centered = super::super::fit(SCREEN, DockEdge::None, 32, 180);
        let mut machine = PlacementMachine::default();

        let orders: Vec<Order> = (0..200)
            .map(|_| machine.handle(tick(centered, target)))
            .filter(|order| *order != Order::Nothing)
            .collect();

        let mut expected = vec![Order::Place(target); 5];
        expected.push(Order::Refuse);
        assert_eq!(orders, expected);
    }

    #[test]
    fn a_notch_in_place_is_left_alone() {
        let target = super::super::fit(SCREEN, DockEdge::Top, 180, 32);
        let mut machine = PlacementMachine::default();

        for _ in 0..100 {
            assert_eq!(machine.handle(tick(target, target)), Order::Nothing);
        }
    }

    #[test]
    fn under_wayland_or_without_a_position_nothing_is_checked() {
        let target = super::super::fit(SCREEN, DockEdge::Left, 32, 180);
        let centered = super::super::fit(SCREEN, DockEdge::None, 32, 180);
        let unknown = [
            Event::Tick {
                elapsed_ms: TICK,
                native_wayland: true,
                actual: Some(centered),
                target: Some(target),
            },
            Event::Tick {
                elapsed_ms: TICK,
                native_wayland: false,
                actual: None,
                target: Some(target),
            },
            Event::Tick {
                elapsed_ms: TICK,
                native_wayland: false,
                actual: Some(centered),
                target: None,
            },
        ];
        for event in unknown {
            let mut machine = PlacementMachine::default();
            for _ in 0..200 {
                assert_eq!(machine.handle(event), Order::Nothing, "{event:?}");
            }
        }
    }

    fn window(x: i32, y: i32) -> Restore {
        Restore {
            position: PhysicalPosition::new(x, y),
            size: PhysicalSize::new(1024, 640),
            maximized: true,
        }
    }

    #[test]
    fn a_window_that_fits_a_screen_comes_back_where_it_was() {
        let second = Rect { x: 1920, ..SCREEN };
        let on_second = window(2200, 100);

        assert_eq!(
            visible(on_second, &[SCREEN, second], Some(SCREEN)),
            on_second
        );
    }

    #[test]
    fn a_window_half_off_screen_comes_back_inside_the_docked_screen() {
        let off = window(-298, 283);

        assert_eq!(visible(off, &[SCREEN], Some(SCREEN)), window(0, 283));
        // Écran inconnu : on la rend telle quelle.
        assert_eq!(visible(off, &[SCREEN], None), off);
    }
}
