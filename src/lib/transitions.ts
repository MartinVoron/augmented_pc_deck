// Transitions Svelte du mouvement « Ressort » (voir motion.ts et DESIGN.md).
// Elles n'animent que la position, l'échelle et l'opacité, et se réduisent à un fondu
// court quand Windows demande de réduire les animations.

import { prefersReducedMotion } from "svelte/motion";
import type { TransitionConfig } from "svelte/transition";
import { DURATION, springCalm, springOut } from "./motion";

type Direction = "in" | "out" | "both";

/** Fondu seul : arrière-plans, et tout le mouvement quand il est réduit. */
export function fade(
  _node: Element,
  _params?: unknown,
  options?: { direction?: Direction },
): TransitionConfig {
  const closing = options?.direction === "out";
  return {
    duration: closing ? DURATION.close : DURATION.fade,
    css: (t) => `opacity: ${t}`,
  };
}

/**
 * La fenêtre naît du bouton qui l'a ouverte (`from`, en général l'élément qui avait le
 * focus) et y retourne en se fermant, plus vite qu'elle ne s'ouvre.
 */
export function popFrom(
  node: Element,
  params: { from?: Element | null } = {},
  options?: { direction?: Direction },
): TransitionConfig {
  if (prefersReducedMotion.current) return fade(node, params, options);
  const closing = options?.direction === "out";
  const box = node.getBoundingClientRect();
  const origin = params.from?.isConnected ? params.from.getBoundingClientRect() : null;
  // Décalage du centre du bouton par rapport au centre de la fenêtre.
  const dx = origin ? origin.left + origin.width / 2 - (box.left + box.width / 2) : 0;
  const dy = origin ? origin.top + origin.height / 2 - (box.top + box.height / 2) : 12;
  return {
    duration: closing ? DURATION.close : DURATION.move,
    easing: closing ? springCalm : springOut,
    css: (t, u) =>
      `transform: translate(${dx * u}px, ${dy * u}px) scale(${0.5 + 0.5 * t});` +
      `opacity: ${Math.min(1, t * 2)}`,
  };
}

/** Panneau qui glisse depuis un bord de la fenêtre (le panneau des processus). */
export function slideFrom(
  node: Element,
  params: { edge?: "right" | "bottom" } = {},
  options?: { direction?: Direction },
): TransitionConfig {
  if (prefersReducedMotion.current) return fade(node, params, options);
  const closing = options?.direction === "out";
  const distance = 48;
  const axis = params.edge === "bottom" ? "Y" : "X";
  return {
    duration: closing ? DURATION.close : DURATION.move,
    easing: closing ? springCalm : springOut,
    css: (t, u) => `transform: translate${axis}(${distance * u}px); opacity: ${Math.min(1, t * 2)}`,
  };
}
