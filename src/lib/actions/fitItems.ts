// Liste d'une tuile sans défilement : n'affiche que les éléments qui tiennent en entier.

/**
 * Bas d'un élément, en pixels depuis le haut de la liste. Un élément en
 * `display: contents` (une ligne de grille, par exemple) n'a pas de boîte : on prend
 * le bas de ses propres enfants.
 */
function bottomOf(element: HTMLElement): number {
  if (getComputedStyle(element).display === "contents") {
    let bottom = 0;
    for (const child of element.children) {
      if (child instanceof HTMLElement) bottom = Math.max(bottom, bottomOf(child));
    }
    return bottom;
  }
  return element.offsetTop + element.offsetHeight;
}

/**
 * Action Svelte : cache les enfants de `node` qui dépassent de sa hauteur, à partir
 * du premier qui ne tient pas (une tuile ne défile jamais, voir DESIGN.md).
 * `onchange` reçoit le nombre d'éléments cachés, pour afficher « + N autres ».
 *
 * `node` doit avoir une hauteur bornée (`flex: 1; min-height: 0`, par exemple) et
 * `overflow: hidden`. Il devient le repère des positions (`position: relative`).
 */
export function fitItems(
  node: HTMLElement,
  onchange?: (hidden: number) => void,
): { update(callback?: (hidden: number) => void): void; destroy(): void } {
  let notify = onchange;
  let reported = -1;
  let frame = 0;

  if (getComputedStyle(node).position === "static") node.style.position = "relative";

  function fit() {
    frame = 0;
    const items = [...node.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
    for (const item of items) item.style.removeProperty("display");
    // Une demi-pixel de marge : les tailles en rem tombent rarement juste.
    const limit = node.clientHeight + 0.5;
    let hidden = 0;
    for (const item of items) {
      if (hidden > 0 || bottomOf(item) > limit) {
        item.style.display = "none";
        hidden++;
      }
    }
    if (hidden !== reported) {
      reported = hidden;
      notify?.(hidden);
      // « + N autres » peut apparaître sous la liste et la raccourcir : on revérifie
      // à l'image suivante (le calcul s'arrête dès que le nombre ne change plus).
      schedule();
    }
  }

  /** Regroupe les changements d'une même image : un seul calcul. */
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(fit);
  }

  // jsdom (tests unitaires) n'a pas de ResizeObserver : rien n'y est mesuré.
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
  resize?.observe(node);
  // Éléments ajoutés, retirés ou dont le texte change (un nouvel e-mail, par exemple).
  const mutations = new MutationObserver(schedule);
  mutations.observe(node, { childList: true, subtree: true, characterData: true });
  fit();

  return {
    update(callback) {
      notify = callback;
      reported = -1;
      schedule();
    },
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      resize?.disconnect();
      mutations.disconnect();
    },
  };
}
