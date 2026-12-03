// Contrôles d'une tuile qu'on ne peut pas atteindre (partagé par les tests de tuiles).

import type { Locator } from "@playwright/test";

/**
 * Boutons et champs de la tuile qu'on ne peut pas atteindre : cachés (hors liste
 * coupée et onglet inactif) ou coupés par le bord de la tuile ou d'un de ses blocs.
 */
export async function unreachableControls(tile: Locator): Promise<string[]> {
  return tile.evaluate((root) => {
    const found: string[] = [];
    const controls = root.querySelectorAll<HTMLElement>(
      "button, input, select, textarea, a[href], [role=button], [role=tab]",
    );
    for (const control of controls) {
      const name =
        control.getAttribute("aria-label") || control.textContent?.trim() || control.tagName;
      if (!control.checkVisibility()) {
        // Élément d'une liste (coupée par fitItems, ou bouton montré au survol) ou
        // d'un onglet inactif : normal.
        if (!control.closest("li, [hidden]")) found.push(`${name} caché`);
        continue;
      }
      const box = control.getBoundingClientRect();
      for (let parent = control.parentElement; parent; parent = parent.parentElement) {
        if (parent === root || getComputedStyle(parent).overflow !== "visible") {
          const frame = parent.getBoundingClientRect();
          const cut =
            box.left < frame.left - 0.5 ||
            box.right > frame.right + 0.5 ||
            box.top < frame.top - 0.5 ||
            box.bottom > frame.bottom + 0.5;
          if (cut) {
            found.push(`${name} coupé`);
            break;
          }
        }
        if (parent === root) break;
      }
    }
    return found;
  });
}
