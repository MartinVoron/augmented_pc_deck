//! Machine du survol de l'encoche : décide quand ouvrir le panneau, quand le
//! replier et quand rapetisser la fenêtre après l'animation de fermeture, sans
//! toucher à la fenêtre (voir `docs/adr/0002-machine-pure-de-l-encoche.md`).
//!
//! L'adaptateur Tauri ([`super::watch`]) lit la souris à chaque tic, la donne à la
//! machine et exécute l'[`Order`] rendu.

use super::{Hover, CLOSE_ANIMATION_MS};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Event {
    /// Tic du suivi de la souris, `elapsed_ms` après le précédent.
    Tick {
        elapsed_ms: u64,
        /// Panneau ouvert, d'après l'état partagé (une commande a pu le changer).
        expanded: bool,
        /// Souris sur l'encoche (ou dans le panneau ouvert). `None` : inconnue
        /// (fenêtre cachée, souris illisible), le tic ne compte pas.
        inside: Option<bool>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Order {
    Nothing,
    /// Ouvrir le panneau.
    Expand,
    /// Replier le panneau.
    Collapse,
    /// Rapetisser la fenêtre à la taille de l'encoche, l'animation de fermeture finie.
    Shrink,
}

/// Survol de l'encoche, pour un ancrage.
#[derive(Debug, Default)]
pub struct HoverMachine {
    hover: Hover,
    /// Temps écoulé depuis le début du suivi, en millisecondes.
    clock: u64,
    /// Heure (selon `clock`) où rapetisser la fenêtre.
    shrink_at: Option<u64>,
    /// La fenêtre garde la taille du panneau et laisse passer les clics (voir
    /// `CLICK_THROUGH`) : rien à rapetisser.
    click_through: bool,
}

impl HoverMachine {
    pub fn new(click_through: bool) -> Self {
        Self {
            click_through,
            ..Self::default()
        }
    }

    pub fn handle(&mut self, event: Event) -> Order {
        let Event::Tick {
            elapsed_ms,
            expanded,
            inside,
        } = event;
        self.clock += elapsed_ms;
        self.hover.expanded = expanded;
        let Some(inside) = inside else {
            return Order::Nothing;
        };
        match self.hover.update(inside, elapsed_ms) {
            Some(true) => {
                self.shrink_at = None;
                return Order::Expand;
            }
            Some(false) => {
                if !self.click_through {
                    self.shrink_at = Some(self.clock + CLOSE_ANIMATION_MS);
                }
                return Order::Collapse;
            }
            None => {}
        }
        if self.shrink_at.is_some_and(|at| self.clock >= at) {
            self.shrink_at = None;
            return Order::Shrink;
        }
        Order::Nothing
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TICK: u64 = 40;

    /// Envoie `count` tics avec la souris `inside`, et rend les ordres non nuls.
    fn ticks(machine: &mut HoverMachine, count: usize, inside: Option<bool>) -> Vec<Order> {
        let mut orders = Vec::new();
        for _ in 0..count {
            let expanded = machine.hover.expanded;
            let order = machine.handle(Event::Tick {
                elapsed_ms: TICK,
                expanded,
                inside,
            });
            if order != Order::Nothing {
                orders.push(order);
            }
        }
        orders
    }

    #[test]
    fn stopping_on_the_notch_opens_then_leaving_closes_and_shrinks_after_the_animation() {
        let mut machine = HoverMachine::new(false);

        assert_eq!(ticks(&mut machine, 10, Some(true)), [Order::Expand]);
        assert_eq!(ticks(&mut machine, 10, Some(false)), [Order::Collapse]);
        // La fenêtre rapetisse après l'animation de fermeture, une seule fois.
        assert_eq!(ticks(&mut machine, 10, Some(false)), [Order::Shrink]);
        assert_eq!(ticks(&mut machine, 10, Some(false)), []);
    }

    #[test]
    fn passing_over_the_notch_without_stopping_does_not_open() {
        let mut machine = HoverMachine::new(false);

        assert_eq!(ticks(&mut machine, 1, Some(true)), []);
        assert_eq!(ticks(&mut machine, 1, Some(false)), []);
        assert_eq!(ticks(&mut machine, 1, Some(true)), []);
    }

    #[test]
    fn a_window_that_lets_clicks_through_never_shrinks() {
        let mut machine = HoverMachine::new(true);

        assert_eq!(ticks(&mut machine, 10, Some(true)), [Order::Expand]);
        assert_eq!(ticks(&mut machine, 30, Some(false)), [Order::Collapse]);
    }

    #[test]
    fn coming_back_during_the_closing_animation_keeps_the_window_big() {
        let mut machine = HoverMachine::new(false);
        ticks(&mut machine, 10, Some(true));
        assert_eq!(ticks(&mut machine, 8, Some(false)), [Order::Collapse]);

        assert_eq!(ticks(&mut machine, 3, Some(true)), [Order::Expand]);
        assert_eq!(ticks(&mut machine, 5, Some(true)), []);
    }

    #[test]
    fn an_unknown_pointer_does_not_count_but_time_goes_on() {
        let mut machine = HoverMachine::new(false);
        ticks(&mut machine, 10, Some(true));
        assert_eq!(ticks(&mut machine, 8, Some(false)), [Order::Collapse]);

        // Fenêtre cachée : ni ouverture ni rapetissement, même après l'animation.
        assert_eq!(ticks(&mut machine, 20, None), []);
        assert_eq!(ticks(&mut machine, 1, Some(false)), [Order::Shrink]);
    }

    #[test]
    fn the_panel_closed_elsewhere_is_not_closed_again() {
        let mut machine = HoverMachine::new(false);
        ticks(&mut machine, 10, Some(true));

        // Une commande a replié le panneau entre deux tics.
        let order = machine.handle(Event::Tick {
            elapsed_ms: TICK,
            expanded: false,
            inside: Some(false),
        });
        assert_eq!(order, Order::Nothing);
        assert_eq!(ticks(&mut machine, 10, Some(false)), []);
    }
}
