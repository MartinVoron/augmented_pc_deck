//! Décision de l'application du réglage `window.dock` : garder la fenêtre telle
//! quelle, l'ancrer, la détacher ou la recréer, sans toucher à la fenêtre (voir
//! `docs/adr/0002-machine-pure-de-l-encoche.md`). L'adaptateur est [`super::apply`].

use crate::modules::settings::config::DockEdge;

/// Un réglage à appliquer.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Change {
    /// Bord actuel.
    pub previous: DockEdge,
    /// Bord demandé.
    pub next: DockEdge,
    /// Fenêtre jamais affichée : au démarrage, ou tout juste recréée.
    pub fresh: bool,
    /// Session Wayland native (layer shell).
    pub native_wayland: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Order {
    /// Même bord : rien à changer, sauf afficher une fenêtre normale neuve.
    Keep { show: bool },
    /// Remplacer la fenêtre par une neuve, qui appliquera le réglage.
    Recreate,
    /// Rendre à la fenêtre son aspect normal, puis l'afficher si elle est neuve.
    Undock { show: bool },
    /// Placer l'encoche contre `next`. `entering` : la fenêtre était normale, il
    /// faut retenir sa taille, lui donner l'aspect d'encoche et suivre la souris.
    Dock { entering: bool },
}

pub fn decide(change: Change) -> Order {
    let Change {
        previous,
        next,
        fresh,
        native_wayland,
    } = change;
    if previous == next {
        return Order::Keep {
            show: fresh && next == DockEdge::None,
        };
    }
    // Sous Wayland, seule une fenêtre jamais affichée peut se coller au bord, et
    // une fenêtre collée ne redevient pas ordinaire : pour ancrer ou détacher en
    // cours de route, la fenêtre est remplacée par une neuve.
    let crosses = (previous == DockEdge::None) != (next == DockEdge::None);
    if crosses && native_wayland && !fresh {
        return Order::Recreate;
    }
    if next == DockEdge::None {
        return Order::Undock { show: fresh };
    }
    Order::Dock {
        entering: previous == DockEdge::None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn change(previous: DockEdge, next: DockEdge) -> Change {
        Change {
            previous,
            next,
            fresh: false,
            native_wayland: false,
        }
    }

    #[test]
    fn docking_a_normal_window_enters_the_dock_and_another_edge_only_moves_it() {
        assert_eq!(
            decide(change(DockEdge::None, DockEdge::Top)),
            Order::Dock { entering: true }
        );
        assert_eq!(
            decide(change(DockEdge::Top, DockEdge::Left)),
            Order::Dock { entering: false }
        );
    }

    #[test]
    fn undocking_shows_the_window_only_when_it_is_new() {
        assert_eq!(
            decide(change(DockEdge::Top, DockEdge::None)),
            Order::Undock { show: false }
        );
        let at_startup = Change {
            fresh: true,
            ..change(DockEdge::Top, DockEdge::None)
        };
        assert_eq!(decide(at_startup), Order::Undock { show: true });
    }

    #[test]
    fn the_same_edge_changes_nothing_but_shows_a_new_normal_window() {
        assert_eq!(
            decide(change(DockEdge::Top, DockEdge::Top)),
            Order::Keep { show: false }
        );
        let new_normal = Change {
            fresh: true,
            ..change(DockEdge::None, DockEdge::None)
        };
        assert_eq!(decide(new_normal), Order::Keep { show: true });
        // Une encoche neuve s'affiche d'elle-même (layer shell) ou à son placement.
        let new_notch = Change {
            fresh: true,
            ..change(DockEdge::Top, DockEdge::Top)
        };
        assert_eq!(decide(new_notch), Order::Keep { show: false });
    }

    #[test]
    fn under_wayland_crossing_between_normal_and_notch_recreates_the_window() {
        let wayland = |previous, next, fresh| Change {
            previous,
            next,
            fresh,
            native_wayland: true,
        };

        assert_eq!(
            decide(wayland(DockEdge::None, DockEdge::Top, false)),
            Order::Recreate
        );
        assert_eq!(
            decide(wayland(DockEdge::Top, DockEdge::None, false)),
            Order::Recreate
        );
        // Changer de bord reste possible sans recréer.
        assert_eq!(
            decide(wayland(DockEdge::Top, DockEdge::Left, false)),
            Order::Dock { entering: false }
        );
        // Une fenêtre neuve (démarrage, ou déjà recréée) s'ancre directement.
        assert_eq!(
            decide(wayland(DockEdge::None, DockEdge::Top, true)),
            Order::Dock { entering: true }
        );
    }
}
