import { beforeEach, describe, expect, it, vi } from "vitest";
import { popFrom, fade, slideFrom } from "./transitions";
import { DURATION } from "./motion";

const reduced = vi.hoisted(() => ({ current: false }));
vi.mock("svelte/motion", () => ({
  prefersReducedMotion: {
    get current() {
      return reduced.current;
    },
  },
}));

function box(left: number, top: number, width: number, height: number) {
  return { left, top, width, height, right: left + width, bottom: top + height } as DOMRect;
}

function nodeAt(rect: DOMRect) {
  const node = document.createElement("div");
  node.getBoundingClientRect = () => rect;
  return node;
}

describe("transitions", () => {
  beforeEach(() => {
    reduced.current = false;
  });

  it("le fondu se ferme plus vite qu'il ne s'ouvre", () => {
    expect(fade(nodeAt(box(0, 0, 1, 1)), {}, { direction: "out" }).duration).toBe(DURATION.close);
    expect(fade(nodeAt(box(0, 0, 1, 1)), {}).duration).toBe(DURATION.fade);
  });

  it("popFrom part du centre du bouton d'origine", () => {
    const node = nodeAt(box(100, 100, 200, 100));
    const origin = nodeAt(box(0, 0, 20, 20));
    if (!origin.isConnected) document.body.appendChild(origin);
    const config = popFrom(node, { from: origin }) as { css: (t: number, u: number) => string };
    // Centre de la fenêtre (200, 150), centre du bouton (10, 10) : décalage (-190, -140).
    expect(config.css(1, 1)).toContain("translate(-190px, -140px)");
    expect(config.css(0, 1)).toContain("scale(0.5)");
  });

  it("popFrom sans bouton d'origine descend de 12 px", () => {
    const config = popFrom(nodeAt(box(0, 0, 10, 10)), {}) as {
      css: (t: number, u: number) => string;
    };
    expect(config.css(1, 1)).toContain("translate(0px, 12px)");
  });

  it("popFrom se ferme avec la durée de fermeture", () => {
    const config = popFrom(nodeAt(box(0, 0, 10, 10)), {}, { direction: "out" });
    expect(config.duration).toBe(DURATION.close);
  });

  it("slideFrom glisse horizontalement depuis le bord droit, verticalement depuis le bas", () => {
    const right = slideFrom(nodeAt(box(0, 0, 1, 1)), { edge: "right" }) as {
      css: (t: number, u: number) => string;
    };
    expect(right.css(1, 1)).toContain("translateX(48px)");
    const bottom = slideFrom(nodeAt(box(0, 0, 1, 1)), { edge: "bottom" }, { direction: "out" }) as {
      css: (t: number, u: number) => string;
      duration: number;
    };
    expect(bottom.css(1, 0)).toContain("translateY(0px)");
    expect(bottom.duration).toBe(DURATION.close);
  });

  it("avec mouvement réduit, les trois transitions deviennent un fondu", () => {
    reduced.current = true;
    const node = nodeAt(box(0, 0, 1, 1));
    expect(popFrom(node, {}).duration).toBe(DURATION.fade);
    expect(slideFrom(node, { edge: "right" }).duration).toBe(DURATION.fade);
  });
});
