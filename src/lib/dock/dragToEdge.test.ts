import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  aimedEdge,
  DIRECTION_LENGTH,
  dragToEdge,
  edgeFromDirection,
  nearestEdge,
  toScreen,
  type DragToEdgeOptions,
} from "./dragToEdge";

const SCREEN = { width: 1920, height: 1040 };
/** Fenêtre ancrée en haut : 800 × 400, centrée, donc de x = 560 à 1360. */
const VIEWPORT = { width: 800, height: 400 };
/** Encoche au milieu du haut de la fenêtre. */
const NOTCH = { x: 400, y: 16 };

describe("toScreen", () => {
  it("place la fenêtre contre son bord, centrée le long de lui", () => {
    expect(toScreen("top", NOTCH, VIEWPORT, SCREEN)).toEqual({ x: 960, y: 16 });
    expect(toScreen("bottom", { x: 400, y: 384 }, VIEWPORT, SCREEN)).toEqual({ x: 960, y: 1024 });
    const side = { width: 400, height: 800 };
    expect(toScreen("left", { x: 16, y: 400 }, side, SCREEN)).toEqual({ x: 16, y: 520 });
    expect(toScreen("right", { x: 384, y: 400 }, side, SCREEN)).toEqual({ x: 1904, y: 520 });
  });
});

describe("nearestEdge", () => {
  it("prend le bord le plus proche, même hors de l'écran", () => {
    expect(nearestEdge({ x: 30, y: 500 }, SCREEN, "top")).toBe("left");
    expect(nearestEdge({ x: 1900, y: 500 }, SCREEN, "top")).toBe("right");
    expect(nearestEdge({ x: 960, y: 1100 }, SCREEN, "top")).toBe("bottom");
    expect(nearestEdge({ x: -50, y: 500 }, SCREEN, "top")).toBe("left");
  });

  it("à égalité, garde le bord actuel", () => {
    expect(nearestEdge({ x: 960, y: 520 }, SCREEN, "bottom")).toBe("bottom");
  });
});

describe("edgeFromDirection", () => {
  it("suit la direction principale d'un geste assez long", () => {
    expect(edgeFromDirection({ x: -200, y: 40 })).toBe("left");
    expect(edgeFromDirection({ x: 200, y: -40 })).toBe("right");
    expect(edgeFromDirection({ x: 30, y: 300 })).toBe("bottom");
    expect(edgeFromDirection({ x: 0, y: -300 })).toBe("top");
    expect(edgeFromDirection({ x: DIRECTION_LENGTH - 1, y: 0 })).toBeNull();
  });
});

describe("aimedEdge", () => {
  const gesture = (end: { x: number; y: number }, screen = SCREEN) => ({
    edge: "top" as const,
    start: NOTCH,
    end,
    viewport: VIEWPORT,
    screen,
  });

  it("vise le bord le plus proche du lâcher", () => {
    // Lâchée à x = 560 - 540 = 20 à l'écran, au milieu de la hauteur : bord gauche.
    expect(aimedEdge(gesture({ x: -540, y: 500 }))).toBe("left");
    expect(aimedEdge(gesture({ x: 1340, y: 500 }))).toBe("right");
    expect(aimedEdge(gesture({ x: 400, y: 1000 }))).toBe("bottom");
  });

  it("ne change rien près du bord actuel, ni pour un petit geste", () => {
    // Glissée le long du haut, même loin : elle reste en haut.
    expect(aimedEdge(gesture({ x: -400, y: 20 }))).toBeNull();
    expect(aimedEdge(gesture({ x: 404, y: 20 }))).toBeNull();
    // Descendue d'un tiers de l'écran seulement.
    expect(aimedEdge(gesture({ x: 400, y: 300 }))).toBeNull();
  });

  it("sans la taille de l'écran, suit la direction du geste", () => {
    const unknown = { width: 0, height: 0 };
    expect(aimedEdge(gesture({ x: 100, y: 60 }, unknown))).toBe("left");
    expect(aimedEdge(gesture({ x: 400, y: 300 }, unknown))).toBe("bottom");
    expect(aimedEdge(gesture({ x: 400, y: 60 }, unknown))).toBeNull();
  });

  it("une fenêtre normale ne vise aucun bord", () => {
    expect(aimedEdge({ ...gesture({ x: -540, y: 500 }), edge: "none" })).toBeNull();
  });
});

/** Envoie un évènement de pointeur (jsdom n'a pas toujours `PointerEvent`). */
function pointer(node: Element, type: string, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, "pointerId", { value: 1 });
  node.dispatchEvent(event);
}

describe("dragToEdge", () => {
  let button: HTMLButtonElement;
  let clicks: number;
  let options: Required<Pick<DragToEdgeOptions, "onhold" | "onaim" | "ondrop">>;
  let destroy: (() => void) | undefined;

  beforeEach(() => {
    vi.stubGlobal("innerWidth", VIEWPORT.width);
    vi.stubGlobal("innerHeight", VIEWPORT.height);
    vi.stubGlobal("screen", { availWidth: SCREEN.width, availHeight: SCREEN.height });
    button = document.createElement("button");
    document.body.append(button);
    clicks = 0;
    button.addEventListener("click", () => clicks++);
    options = { onhold: vi.fn(), onaim: vi.fn(), ondrop: vi.fn() };
    destroy = dragToEdge(button, { edge: "top", ...options })?.destroy;
  });

  afterEach(() => {
    destroy?.();
    button.remove();
    vi.unstubAllGlobals();
  });

  it("un appui sans mouvement reste un clic", () => {
    pointer(button, "pointerdown", 400, 16);
    pointer(button, "pointermove", 403, 18);
    pointer(button, "pointerup", 403, 18);
    button.click();

    expect(clicks).toBe(1);
    expect(options.onhold).not.toHaveBeenCalled();
    expect(options.ondrop).not.toHaveBeenCalled();
  });

  it("un glisser vise un bord, garde le panneau ouvert, puis ancre sans cliquer", () => {
    pointer(button, "pointerdown", 400, 16);
    pointer(button, "pointermove", 300, 100);
    expect(options.onhold).toHaveBeenLastCalledWith(true);
    expect(button.dataset.dragging).toBe("");
    expect(options.onaim).not.toHaveBeenCalled();

    pointer(button, "pointermove", -540, 500);
    expect(options.onaim).toHaveBeenLastCalledWith("left");

    pointer(button, "pointerup", -540, 500);
    button.click();

    expect(options.ondrop).toHaveBeenCalledWith("left");
    expect(options.onhold).toHaveBeenLastCalledWith(false);
    expect(options.onaim).toHaveBeenLastCalledWith(null);
    expect(button.dataset.dragging).toBeUndefined();
    expect(clicks).toBe(0);
  });

  it("lâchée près de son bord, l'encoche ne bouge pas", () => {
    pointer(button, "pointerdown", 400, 16);
    pointer(button, "pointermove", 100, 20);
    pointer(button, "pointerup", 100, 20);

    expect(options.ondrop).not.toHaveBeenCalled();
    expect(options.onhold).toHaveBeenLastCalledWith(false);
  });

  it("un clic au clavier après un glisser lâché ailleurs n'est pas avalé", async () => {
    pointer(button, "pointerdown", 400, 16);
    pointer(button, "pointermove", 100, 20);
    pointer(button, "pointerup", 100, 20);
    await new Promise((resolve) => setTimeout(resolve, 0));
    button.click();

    expect(clicks).toBe(1);
  });
});

describe("coins", () => {
  it("un point près de deux bords adjacents désigne le coin", () => {
    expect(nearestEdge({ x: 5, y: 5 }, SCREEN, "left")).toBe("top-left");
    expect(nearestEdge({ x: 1910, y: 1030 }, SCREEN, "top")).toBe("bottom-right");
  });

  it("un point près d'un seul bord désigne ce bord", () => {
    expect(nearestEdge({ x: 960, y: 5 }, SCREEN, "left")).toBe("top");
  });

  it("un coin se place dans le coin de l'écran", () => {
    const viewport = { width: 180, height: 32 };
    expect(toScreen("bottom-right", { x: 0, y: 0 }, viewport, SCREEN)).toEqual({
      x: 1740,
      y: 1008,
    });
    expect(toScreen("top-left", { x: 0, y: 0 }, viewport, SCREEN)).toEqual({ x: 0, y: 0 });
  });
});
