import { afterEach, describe, expect, it, vi } from "vitest";
import { fitItems } from "./fitItems";

/** Donne une géométrie aux éléments jsdom, qui n'en calcule aucune. */
function layout(node: HTMLElement, heights: number[], clientHeight: number) {
  Object.defineProperty(node, "clientHeight", { configurable: true, get: () => clientHeight });
  [...node.children].forEach((child, index) => {
    const item = child as HTMLElement;
    Object.defineProperty(item, "offsetTop", {
      configurable: true,
      get: () => heights.slice(0, index).reduce((a, b) => a + b, 0),
    });
    Object.defineProperty(item, "offsetHeight", { configurable: true, get: () => heights[index] });
  });
}

function list(count: number): HTMLElement {
  const node = document.createElement("ul");
  for (let i = 0; i < count; i++) node.appendChild(document.createElement("li"));
  document.body.appendChild(node);
  return node;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("fitItems", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("cache les éléments qui dépassent, à partir du premier", async () => {
    const node = list(4);
    layout(node, [30, 30, 30, 30], 70);
    const onchange = vi.fn();
    const action = fitItems(node, onchange);
    await settle();
    const shown = [...node.children].map((c) => (c as HTMLElement).style.display);
    expect(shown).toEqual(["", "", "none", "none"]);
    expect(onchange).toHaveBeenCalledWith(2);
    action.destroy();
  });

  it("donne la position relative au conteneur qui était statique", () => {
    const node = list(0);
    fitItems(node);
    expect(node.style.position).toBe("relative");
  });

  it("garde une position déjà définie", () => {
    const node = list(0);
    node.style.position = "absolute";
    fitItems(node);
    expect(node.style.position).toBe("absolute");
  });

  it("mesure les enfants en display: contents par leurs propres enfants", async () => {
    const node = list(2);
    const row = node.children[0] as HTMLElement;
    const cell = document.createElement("span");
    row.appendChild(cell);
    row.style.display = "contents";
    const original = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element) =>
      el === row
        ? ({ display: "contents", position: "static" } as CSSStyleDeclaration)
        : original(el),
    );
    layout(node, [40, 40], 60);
    Object.defineProperty(cell, "offsetTop", { configurable: true, get: () => 0 });
    Object.defineProperty(cell, "offsetHeight", { configurable: true, get: () => 50 });
    const onchange = vi.fn();
    fitItems(node, onchange);
    await settle();
    expect(onchange).toHaveBeenCalledWith(1);
  });

  it("met à jour le rappel et recalcule", async () => {
    const node = list(3);
    layout(node, [30, 30, 30], 40);
    const action = fitItems(node);
    const later = vi.fn();
    action.update(later);
    await settle();
    expect(later).toHaveBeenCalledWith(2);
    action.destroy();
  });

  it("utilise l'observateur de taille quand il existe", () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(public cb: () => void) {}
        observe = observe;
        disconnect = disconnect;
      },
    );
    const node = list(1);
    const action = fitItems(node);
    expect(observe).toHaveBeenCalledWith(node);
    action.destroy();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
