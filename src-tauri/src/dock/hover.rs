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
        /// Panneau ouvert au clavier (raccourci global) : il reste ouvert même
        /// sans la souris dessus, jusqu'au raccourci, à Échap ou à un clic ailleurs.
        pinned: bool,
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
    /// Panneau replié par une commande (Échap) souris dessus : il ne se rouvre
    /// pas tant que la souris n'est pas sortie de l'encoche.
    wait_leave: bool,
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
            pinned,
            inside,
        } = event;
        self.clock += elapsed_ms;
        if !self.hover.expanded && expanded {
            // Ouvert ailleurs (raccourci) : la fenêtre ne doit plus rapetisser.
            self.shrink_at = None;
            self.wait_leave = false;
        }
        if self.hover.expanded && !expanded {
            // Replié ailleurs (Échap) : la fenêtre rapetisse après l'animation, et
            // le panneau attend que la souris sorte pour se rouvrir.
            self.wait_leave = true;
            if !self.click_through {
                self.shrink_at = Some(self.clock + CLOSE_ANIMATION_MS);
            }
        }
        self.hover.expanded = expanded;
        if expanded && pinned {
            // Ouvert au clavier : la souris ne le replie pas.
            return Order::Nothing;
        }
        let Some(inside) = inside else {
            return Order::Nothing;
        };
        if self.wait_leave {
            if inside {
                return self.shrink_if_due();
            }
            self.wait_leave = false;
        }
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
        self.shrink_if_due()
    }

    fn shrink_if_due(&mut self) -> Order {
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
                pinned: false,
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

    /// Replie le panneau ouvert comme le ferait une commande, entre deux tics.
    fn collapse_elsewhere(machine: &mut HoverMachine, inside: bool) -> Order {
        machine.handle(Event::Tick {
            elapsed_ms: TICK,
            expanded: false,
            pinned: false,
            inside: Some(inside),
        })
    }

    /// Envoie `count` tics, panneau ouvert au clavier, et rend les ordres non nuls.
    fn pinned_ticks(machine: &mut HoverMachine, count: usize, inside: Option<bool>) -> Vec<Order> {
        let mut orders = Vec::new();
        for _ in 0..count {
            let order = machine.handle(Event::Tick {
                elapsed_ms: TICK,
                expanded: true,
                pinned: true,
                inside,
            });
            if order != Order::Nothing {
                orders.push(order);
            }
        }
        orders
    }

    #[test]
    fn the_panel_closed_elsewhere_is_not_closed_again_but_shrinks() {
        let mut machine = HoverMachine::new(false);
        ticks(&mut machine, 10, Some(true));

        assert_eq!(collapse_elsewhere(&mut machine, false), Order::Nothing);
        // Pas de second repli, mais la fenêtre rapetisse après l'animation.
        assert_eq!(ticks(&mut machine, 10, Some(false)), [Order::Shrink]);
        assert_eq!(ticks(&mut machine, 10, Some(false)), []);
    }

    #[test]
    fn closed_with_escape_under_the_mouse_it_waits_for_the_mouse_to_leave() {
        let mut machine = HoverMachine::new(false);
        ticks(&mut machine, 10, Some(true));

        // Échap, souris toujours sur l'encoche : pas de réouverture.
        assert_eq!(collapse_elsewhere(&mut machine, true), Order::Nothing);
        assert_eq!(ticks(&mut machine, 20, Some(true)), [Order::Shrink]);

        // La souris sort puis revient : le panneau se rouvre.
        assert_eq!(ticks(&mut machine, 1, Some(false)), []);
        assert_eq!(ticks(&mut machine, 10, Some(true)), [Order::Expand]);
    }

    #[test]
    fn closed_with_escape_a_click_through_window_also_waits_and_never_shrinks() {
        let mut machine = HoverMachine::new(true);
        ticks(&mut machine, 10, Some(true));

        assert_eq!(collapse_elsewhere(&mut machine, true), Order::Nothing);
        assert_eq!(ticks(&mut machine, 20, Some(true)), []);
        // Une souris inconnue ne compte pas comme une sortie.
        assert_eq!(ticks(&mut machine, 5, None), []);
        assert_eq!(ticks(&mut machine, 5, Some(true)), []);
        assert_eq!(ticks(&mut machine, 1, Some(false)), []);
        assert_eq!(ticks(&mut machine, 10, Some(true)), [Order::Expand]);
    }

    #[test]
    fn opened_with_the_shortcut_it_stays_open_without_the_mouse() {
        let mut machine = HoverMachine::new(false);

        // Souris loin de l'encoche : le panneau reste ouvert.
        assert_eq!(pinned_ticks(&mut machine, 30, Some(false)), []);
        // Ni la souris qui passe dessus puis repart.
        assert_eq!(pinned_ticks(&mut machine, 5, Some(true)), []);
        assert_eq!(pinned_ticks(&mut machine, 30, Some(false)), []);
    }

    #[test]
    fn opened_with_the_shortcut_during_the_closing_animation_it_does_not_shrink() {
        let mut machine = HoverMachine::new(false);
        ticks(&mut machine, 10, Some(true));
        assert_eq!(ticks(&mut machine, 8, Some(false)), [Order::Collapse]);

        // Raccourci avant la fin de l'animation : la fenêtre garde sa taille.
        assert_eq!(pinned_ticks(&mut machine, 20, Some(false)), []);
    }

    #[test]
    fn closed_with_the_shortcut_it_shrinks_then_the_mouse_opens_it_again() {
        let mut machine = HoverMachine::new(false);
        pinned_ticks(&mut machine, 5, Some(false));

        // Replié par le raccourci, souris ailleurs : la fenêtre rapetisse.
        assert_eq!(collapse_elsewhere(&mut machine, false), Order::Nothing);
        assert_eq!(ticks(&mut machine, 10, Some(false)), [Order::Shrink]);
        // Le survol reprend comme avant.
        assert_eq!(ticks(&mut machine, 10, Some(true)), [Order::Expand]);
    }

    #[test]
    fn closed_with_the_shortcut_under_the_mouse_it_waits_for_the_mouse_to_leave() {
        let mut machine = HoverMachine::new(true);
        pinned_ticks(&mut machine, 5, Some(true));

        assert_eq!(collapse_elsewhere(&mut machine, true), Order::Nothing);
        assert_eq!(ticks(&mut machine, 20, Some(true)), []);
        assert_eq!(ticks(&mut machine, 1, Some(false)), []);
        assert_eq!(ticks(&mut machine, 10, Some(true)), [Order::Expand]);
    }
}
