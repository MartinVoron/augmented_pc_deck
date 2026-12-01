// Mouvement « Ressort » : durées et courbes communes à toute l'interface.
//
// Les courbes viennent d'un ressort amorti. En CSS, elles s'écrivent avec `linear()`
// (variables --spring et --spring-calm de theme.css, vérifiées par motion.test.ts) ;
// en JavaScript (transitions Svelte), on utilise directement les fonctions ci-dessous.
//
// Règles : seules la position, l'échelle et l'opacité bougent ; le mouvement visible
// dure 200 à 250 ms ; avec « Réduire les animations », seulement des fondus courts.

/** Durées en millisecondes (mêmes valeurs que les variables --duration-* de theme.css). */
export const DURATION = {
  /** Touche qui s'enfonce : tout de suite. */
  press: 80,
  /** Fondu court, et seule animation quand le mouvement est réduit. */
  fade: 120,
  /** Mouvement principal : arrivée d'une tuile, d'une fenêtre, rebond d'une touche. */
  move: 240,
  /** Fermeture : plus courte que l'ouverture. */
  close: 160,
  /** Écart entre deux tuiles qui arrivent en cascade. */
  stagger: 20,
} as const;

/** Au-delà, les tuiles arrivent toutes ensemble (la cascade reste sous 200 ms). */
export const STAGGER_MAX = 8;

/**
 * Ressort amorti qui part de 0 et se pose sur 1 à t = 1.
 * `damping` < 1 dépasse un peu la cible, 1 ne dépasse pas ; `stiffness` règle la
 * vitesse du ressort ; `velocity` lance le mouvement (départ rapide).
 */
export function spring(damping: number, stiffness: number, velocity = 0): (t: number) => number {
  const w = stiffness;
  const decay = damping * w;
  // Écart à la cible : -1 au départ, lancé à la vitesse `velocity`.
  const curve = (t: number) => {
    if (damping >= 1) return 1 + (-1 + (velocity - w) * t) * Math.exp(-w * t);
    const wd = w * Math.sqrt(1 - damping * damping);
    const b = (velocity - decay) / wd;
    return 1 + Math.exp(-decay * t) * (-Math.cos(wd * t) + b * Math.sin(wd * t));
  };
  const end = curve(1);
  // On recale la fin exactement sur 1 pour que le mouvement se termine sans saut.
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : curve(t) / end);
}

/** Ressort avec un léger dépassement : arrivées, rebond des touches, pastille du rail. */
export const springOut = spring(0.72, 7, 4);
/** Ressort sans dépassement : fermetures et déplacements. */
export const springCalm = spring(1, 8, 4);

/** Écrit une courbe en `linear()` CSS, avec `steps` points. */
export function toCssLinear(easing: (t: number) => number, steps = 24): string {
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const value = Math.round(easing(i / steps) * 1000) / 1000;
    return String(value);
  });
  return `linear(${points.join(", ")})`;
}
