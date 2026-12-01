//! Machine du glisser de la fenêtre normale : décide, sans toucher à la fenêtre,
//! si un déplacement est un glisser de l'utilisateur et si le lâcher ancre la
//! fenêtre à un bord (voir `docs/adr/0002-machine-pure-de-l-encoche.md`).
//!
//! Elle reçoit des [`Event`] avec l'heure, et rend des [`Order`] que l'adaptateur
//! Tauri ([`super::on_moved`]) exécute.

use std::time::{Duration, Instant};

use tauri::PhysicalPosition;

use super::{
    edge_at, grown, Rect, Restore, DRAG_EDGE_MARGIN, DRAG_QUIET_MS, DRAG_WINDOW_MARGIN,
    STARTUP_GRACE,
};
use crate::modules::settings::config::DockEdge;

/// Ce que la machine doit savoir de l'ancrage quand la fenêtre bouge.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Context {
    /// Session Wayland : la souris et la fenêtre y sont souvent lues en 0,0.
    pub wayland: bool,
    /// Bord où la fenêtre est ancrée.
    pub edge: DockEdge,
    /// Réglage `window.dockOnDrag`.
    pub dock_on_drag: bool,
    /// Démarrage de l'application (premier réglage appliqué).
    pub started: Option<Instant>,
    /// Jusqu'à quand ignorer les déplacements faits par l'ancrage lui-même.
    pub ignore_moves_until: Option<Instant>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Event {
    /// La fenêtre principale a bougé.
    Moved(Context),
    /// Taille et position de la fenêtre lues au début du glisser (après [`Order::Watch`]).
    Grabbed(Option<Restore>),
    /// Tic du suivi du glisser.
    Tick {
        /// Un bouton de la souris est enfoncé (seul Windows le dit).
        button_down: bool,
    },
    /// Fenêtre lâchée (après [`Order::Release`]) : souris, fenêtre et écran sous la souris.
    Released {
        cursor: (f64, f64),
        window: Option<Rect>,
        monitor: Option<Rect>,
        /// Position de la fenêtre, retenue si elle ne s'ancre pas.
        position: Option<PhysicalPosition<i32>>,
    },
    /// L'ancrage change de bord : le glisser en cours est abandonné.
    Cancel,
    /// Fenêtre détachée et posée à cette position.
    Settled(Option<PhysicalPosition<i32>>),
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Order {
    Nothing,
    /// Un glisser commence : lire la fenêtre ([`Event::Grabbed`]) et la suivre par tics.
    Watch,
    /// Le glisser continue : tic suivant.
    Wait,
    /// Plus de glisser à suivre.
    Stop,
    /// Glisser fini : lire la souris et la fenêtre ([`Event::Released`]).
    Release,
    /// Ancrer la fenêtre à ce bord, en retenant sa taille et sa position d'avant
    /// le glisser.
    Dock {
        edge: DockEdge,
        start: Option<Restore>,
    },
}

/// Glisser de la fenêtre normale.
#[derive(Debug, Default)]
pub struct DragMachine {
    /// Glisser en cours.
    drag: Option<Drag>,
    /// Glisser fini, en attente du lâcher.
    released: Option<Drag>,
    /// Position de la fenêtre à la fin du dernier glisser (ou au détachement) : le
    /// point de départ du glisser suivant. Certains systèmes ne signalent le
    /// déplacement qu'une fois la fenêtre lâchée.
    settled: Option<PhysicalPosition<i32>>,
}

#[derive(Debug, Clone, Copy)]
struct Drag {
    last_move: Instant,
    start: Option<Restore>,
}

impl DragMachine {
    pub fn handle(&mut self, event: Event, now: Instant) -> Order {
        match event {
            Event::Moved(context) => self.moved(context, now),
            Event::Grabbed(mut start) => {
                if let Some(drag) = self.drag.as_mut() {
                    if let (Some(geometry), Some(position)) = (start.as_mut(), self.settled) {
                        geometry.position = position;
                    }
                    drag.start = start;
                }
                Order::Nothing
            }
            Event::Tick { button_down } => {
                let Some(drag) = self.drag else {
                    return Order::Stop;
                };
                let quiet = now.saturating_duration_since(drag.last_move)
                    >= Duration::from_millis(DRAG_QUIET_MS);
                if !quiet || button_down {
                    return Order::Wait;
                }
                self.released = self.drag.take();
                Order::Release
            }
            Event::Released {
                cursor,
                window,
                monitor,
                position,
            } => self.released(cursor, window, monitor, position),
            Event::Cancel => {
                self.drag = None;
                Order::Nothing
            }
            Event::Settled(position) => {
                self.settled = position;
                Order::Nothing
            }
        }
    }

    /// La fenêtre a bougé. Si c'est l'utilisateur qui la glisse (fenêtre normale,
    /// réglage actif), on suit le glisser jusqu'à sa fin.
    fn moved(&mut self, context: Context, now: Instant) -> Order {
        // Sous Wayland, même par XWayland, la souris et la fenêtre sont souvent lues
        // en 0,0, contre le bord : glisser la fenêtre ne peut pas l'ancrer.
        if context.wayland {
            return Order::Nothing;
        }
        // Au démarrage, le bureau place lui-même la fenêtre : ce n'est pas un glisser.
        let starting = context
            .started
            .is_some_and(|at| now.saturating_duration_since(at) < STARTUP_GRACE);
        let ignored = starting || context.ignore_moves_until.is_some_and(|until| now < until);
        if context.edge != DockEdge::None || !context.dock_on_drag || ignored {
            return Order::Nothing;
        }
        if let Some(drag) = self.drag.as_mut() {
            drag.last_move = now;
            return Order::Nothing;
        }
        self.drag = Some(Drag {
            last_move: now,
            start: None,
        });
        Order::Watch
    }

    /// Fin d'un glisser : ancre la fenêtre si la souris est contre un bord de l'écran.
    fn released(
        &mut self,
        (x, y): (f64, f64),
        window: Option<Rect>,
        monitor: Option<Rect>,
        position: Option<PhysicalPosition<i32>>,
    ) -> Order {
        let Some(drag) = self.released.take() else {
            return Order::Nothing;
        };
        // Un vrai glisser tient la fenêtre par sa barre de titre : la souris est dessus.
        // Sinon (souris inconnue, lue en 0,0 sous XWayland), ce n'est pas un glisser.
        let on_window = window.is_some_and(|rect| grown(rect, DRAG_WINDOW_MARGIN).contains(x, y));
        let Some(monitor) = monitor.filter(|_| on_window) else {
            return Order::Nothing;
        };
        match edge_at(monitor, x, y, DRAG_EDGE_MARGIN) {
            DockEdge::None => {
                self.settled = position;
                Order::Nothing
            }
            edge => Order::Dock {
                edge,
                start: drag.start,
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::PhysicalSize;

    const SCREEN: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1080,
    };
    const WINDOW: Rect = Rect {
        x: 400,
        y: 300,
        width: 1024,
        height: 640,
    };

    fn context(start: Instant) -> Context {
        Context {
            wayland: false,
            edge: DockEdge::None,
            dock_on_drag: true,
            started: Some(start - Duration::from_secs(10)),
            ignore_moves_until: None,
        }
    }

    fn geometry(x: i32, y: i32) -> Restore {
        Restore {
            position: PhysicalPosition::new(x, y),
            size: PhysicalSize::new(1024, 640),
            maximized: false,
        }
    }

    fn ms(start: Instant, ms: u64) -> Instant {
        start + Duration::from_millis(ms)
    }

    /// Glisse la fenêtre puis la lâche, souris en `cursor`, fenêtre en `window`.
    fn drag_and_drop(machine: &mut DragMachine, cursor: (f64, f64), window: Rect) -> Order {
        let t = Instant::now();
        assert_eq!(machine.handle(Event::Moved(context(t)), t), Order::Watch);
        machine.handle(Event::Grabbed(Some(geometry(400, 300))), t);
        assert_eq!(
            machine.handle(Event::Moved(context(t)), ms(t, 100)),
            Order::Nothing
        );
        assert_eq!(
            machine.handle(Event::Tick { button_down: false }, ms(t, 200)),
            Order::Wait
        );
        assert_eq!(
            machine.handle(Event::Tick { button_down: false }, ms(t, 400)),
            Order::Release
        );
        machine.handle(
            Event::Released {
                cursor,
                window: Some(window),
                monitor: Some(SCREEN),
                position: Some(PhysicalPosition::new(window.x, window.y)),
            },
            ms(t, 400),
        )
    }

    #[test]
    fn dropping_against_an_edge_docks_with_the_size_before_the_drag() {
        let mut machine = DragMachine::default();
        let window = Rect { y: 0, ..WINDOW };

        let order = drag_and_drop(&mut machine, (900.0, 1.0), window);

        assert_eq!(
            order,
            Order::Dock {
                edge: DockEdge::Top,
                start: Some(geometry(400, 300)),
            }
        );
    }

    #[test]
    fn dropping_in_the_middle_remembers_where_the_next_drag_starts() {
        let mut machine = DragMachine::default();
        let moved = Rect {
            x: 700,
            y: 200,
            ..WINDOW
        };

        assert_eq!(
            drag_and_drop(&mut machine, (900.0, 220.0), moved),
            Order::Nothing
        );

        // Le système n'a signalé le déplacement qu'au lâcher : le glisser suivant part
        // de la position retenue, pas de celle lue à son début.
        let order = drag_and_drop(&mut machine, (900.0, 1.0), Rect { y: 0, ..WINDOW });
        assert_eq!(
            order,
            Order::Dock {
                edge: DockEdge::Top,
                start: Some(geometry(700, 200)),
            }
        );
    }

    #[test]
    fn a_held_button_keeps_the_drag_going() {
        let mut machine = DragMachine::default();
        let t = Instant::now();
        machine.handle(Event::Moved(context(t)), t);

        let tick = Event::Tick { button_down: true };
        assert_eq!(machine.handle(tick, ms(t, 1000)), Order::Wait);
        assert_eq!(
            machine.handle(Event::Tick { button_down: false }, ms(t, 1000)),
            Order::Release
        );
        assert_eq!(
            machine.handle(Event::Tick { button_down: false }, ms(t, 1100)),
            Order::Stop
        );
    }

    #[test]
    fn a_cursor_away_from_the_window_is_not_a_drag() {
        let mut machine = DragMachine::default();

        // Souris lue en 0,0 (XWayland) alors que la fenêtre est au milieu.
        assert_eq!(
            drag_and_drop(&mut machine, (0.0, 0.0), WINDOW),
            Order::Nothing
        );
        // Juste à côté de la fenêtre, dans la marge : c'est bien un glisser.
        let window = Rect { y: 20, ..WINDOW };
        assert_eq!(
            drag_and_drop(&mut machine, (900.0, 0.0), window),
            Order::Dock {
                edge: DockEdge::Top,
                start: Some(geometry(400, 300)),
            }
        );
    }

    #[test]
    fn moves_that_are_not_a_drag_are_ignored() {
        let t = Instant::now();
        let cases = [
            Context {
                wayland: true,
                ..context(t)
            },
            Context {
                dock_on_drag: false,
                ..context(t)
            },
            Context {
                edge: DockEdge::Left,
                ..context(t)
            },
            // Le bureau place la fenêtre au démarrage.
            Context {
                started: Some(t - Duration::from_millis(1500)),
                ..context(t)
            },
            // L'ancrage vient lui-même de déplacer la fenêtre.
            Context {
                ignore_moves_until: Some(ms(t, 300)),
                ..context(t)
            },
        ];
        for case in cases {
            let mut machine = DragMachine::default();
            assert_eq!(
                machine.handle(Event::Moved(case), t),
                Order::Nothing,
                "{case:?}"
            );
            assert_eq!(
                machine.handle(Event::Tick { button_down: false }, ms(t, 500)),
                Order::Stop
            );
        }
    }

    #[test]
    fn moves_after_the_grace_periods_start_a_drag() {
        let t = Instant::now();
        let late = Context {
            started: Some(t - Duration::from_secs(2)),
            ignore_moves_until: Some(t),
            ..context(t)
        };
        assert_eq!(
            DragMachine::default().handle(Event::Moved(late), t),
            Order::Watch
        );
    }

    #[test]
    fn a_new_edge_cancels_the_drag() {
        let mut machine = DragMachine::default();
        let t = Instant::now();
        machine.handle(Event::Moved(context(t)), t);

        machine.handle(Event::Cancel, ms(t, 100));

        assert_eq!(
            machine.handle(Event::Tick { button_down: false }, ms(t, 500)),
            Order::Stop
        );
    }

    #[test]
    fn a_detached_window_starts_its_next_drag_where_it_was_put() {
        let mut machine = DragMachine::default();
        machine.handle(
            Event::Settled(Some(PhysicalPosition::new(50, 60))),
            Instant::now(),
        );

        let order = drag_and_drop(&mut machine, (1919.0, 500.0), Rect { x: 1000, ..WINDOW });

        assert_eq!(
            order,
            Order::Dock {
                edge: DockEdge::Right,
                start: Some(geometry(50, 60)),
            }
        );
    }
}
