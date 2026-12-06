/**
 * Mode présentation : pendant un partage d'écran, les textes personnels (e-mails,
 * notifications, tâches) sont floutés. Le réglage n'est pas enregistré : l'application
 * s'ouvre toujours hors mode présentation.
 */
export const presentation = $state({ masque: false });

/** Bascule le mode présentation (raccourci Ctrl+Maj+P). */
export function togglePresentation(): void {
  presentation.masque = !presentation.masque;
}

/** Ctrl+Maj+P, sans autre touche. */
export function estRaccourciPresentation(event: KeyboardEvent): boolean {
  return (
    event.ctrlKey &&
    event.shiftKey &&
    !event.altKey &&
    !event.metaKey &&
    event.key.toLowerCase() === "p"
  );
}

/** Reflète le mode sur la page, pour que la feuille de style floute les éléments `data-sensible`. */
export function appliquerPresentation(): void {
  const racine = document.documentElement;
  if (presentation.masque) racine.dataset.presentation = "masque";
  else delete racine.dataset.presentation;
}
