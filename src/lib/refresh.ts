// Délai de rafraîchissement des tuiles qui interrogent un service (GitHub, Gmail…).

/** Limites d'un délai de rafraîchissement, en minutes. */
export const MIN_REFRESH_MINUTES = 1;
export const MAX_REFRESH_MINUTES = 60;

/**
 * Ramène un délai saisi entre 1 et 60 minutes, arrondi.
 * S'il est illisible, prend `defaultMinutes`, la valeur par défaut du module.
 */
export function clampRefreshMinutes(minutes: number | undefined, defaultMinutes: number): number {
  if (!minutes || !Number.isFinite(minutes)) return defaultMinutes;
  return Math.min(MAX_REFRESH_MINUTES, Math.max(MIN_REFRESH_MINUTES, Math.round(minutes)));
}
