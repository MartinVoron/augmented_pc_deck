// Détecteur de chevauchements, partagé par les tests Playwright.
//
// Pour chaque conteneur (rail, tuile, barre de titre, dialogue), la partie visible de
// chacun de ses descendants doit rester dans sa boîte, bordure exclue. Un élément rogné
// par un ancêtre qui défile ou masque son débordement ne compte que pour sa partie visible.
// Des blocs voisins (rail, barre de titre, tuiles) ne doivent pas non plus se couvrir.

import type { Page } from "@playwright/test";

/** Conteneurs dont aucun enfant ne doit sortir. */
const CONTAINERS = ["nav.rail", "header.titlebar", "section.tile", ".dialog"];
/** Blocs voisins qui ne doivent pas se couvrir. */
const SIBLINGS = ["nav.rail", "header.titlebar", "section.tile"];

/** Liste lisible des débordements et des chevauchements de la page affichée (vide si aucun). */
export async function findOverlaps(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ containers, siblings }) => {
      // Une demi-unité de pixel d'écart : arrondis de la mise à l'échelle.
      const TOLERANCE = 0.5;
      type Box = { left: number; top: number; right: number; bottom: number };
      const problems: string[] = [];

      const name = (el: Element) => {
        const label =
          el.getAttribute("aria-label") ||
          el.getAttribute("title") ||
          (el.textContent ?? "").trim().slice(0, 24);
        const tag = el.tagName.toLowerCase() + (el.classList[0] ? `.${el.classList[0]}` : "");
        return `« ${label} » <${tag}>`;
      };

      const intersect = (a: Box, b: Box): Box => ({
        left: Math.max(a.left, b.left),
        top: Math.max(a.top, b.top),
        right: Math.min(a.right, b.right),
        bottom: Math.min(a.bottom, b.bottom),
      });
      const empty = (b: Box) => b.right - b.left <= 0.01 || b.bottom - b.top <= 0.01;

      /** Boîte intérieure : sans la bordure. */
      const inner = (el: Element): Box => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return {
          left: r.left + parseFloat(s.borderLeftWidth),
          top: r.top + parseFloat(s.borderTopWidth),
          right: r.right - parseFloat(s.borderRightWidth),
          bottom: r.bottom - parseFloat(s.borderBottomWidth),
        };
      };

      const clips = (el: Element) => {
        const s = getComputedStyle(el);
        return s.overflowX !== "visible" || s.overflowY !== "visible";
      };

      /** Texte réservé aux lecteurs d'écran : il n'occupe pas de place visible. */
      const screenReaderOnly = (el: Element) => {
        const s = getComputedStyle(el);
        return s.clipPath === "inset(50%)" || (s.position === "absolute" && el.clientWidth <= 1);
      };

      const shown = (el: Element) =>
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true });

      for (const selector of containers) {
        for (const container of document.querySelectorAll(selector)) {
          if (!shown(container)) continue;
          const bounds = inner(container);
          for (const child of container.querySelectorAll("*")) {
            if (!shown(child) || screenReaderOnly(child)) continue;
            const r = child.getBoundingClientRect();
            let visible: Box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
            // Partie visible : rognée par les ancêtres qui masquent leur débordement.
            for (let up = child.parentElement; up && up !== container; up = up.parentElement) {
              if (clips(up)) visible = intersect(visible, inner(up));
            }
            if (empty(visible)) continue;
            const worst = Math.max(
              bounds.left - visible.left,
              bounds.top - visible.top,
              visible.right - bounds.right,
              visible.bottom - bounds.bottom,
            );
            if (worst > TOLERANCE) {
              problems.push(
                `${name(child)} dépasse de ${worst.toFixed(1)} px de ${name(container)}`,
              );
            }
          }
        }
      }

      const blocks = siblings.flatMap((s) => [...document.querySelectorAll(s)]).filter(shown);
      for (let i = 0; i < blocks.length; i++) {
        for (let j = i + 1; j < blocks.length; j++) {
          const [a, b] = [blocks[i], blocks[j]];
          if (a.contains(b) || b.contains(a)) continue;
          const common = intersect(a.getBoundingClientRect(), b.getBoundingClientRect());
          const w = common.right - common.left;
          const h = common.bottom - common.top;
          if (w > TOLERANCE && h > TOLERANCE) {
            problems.push(
              `${name(a)} et ${name(b)} se couvrent (${w.toFixed(1)} × ${h.toFixed(1)} px)`,
            );
          }
        }
      }
      return problems;
    },
    { containers: CONTAINERS, siblings: SIBLINGS },
  );
}
