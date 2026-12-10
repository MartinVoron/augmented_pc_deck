import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  applyWindowPreset,
  measureGrid,
  tileMetrics,
  windowGrid,
  windowSizeFor,
} from "./windowGrid.svelte";
import { WINDOW_PRESETS } from "./sizes";

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: vi.fn(),
  LogicalSize: class {
    constructor(
      public width: number,
      public height: number,
    ) {}
  },
}));

const area = (clientWidth: number, clientHeight: number, reserved = 40) => ({
  content: { clientWidth, clientHeight } as HTMLElement,
  reserved,
});

describe("grille de la fenêtre normale", () => {
  beforeEach(() => {
    windowGrid.columns = 0;
    windowGrid.rows = 0;
  });

  it("mesure les cases qui tiennent, en retirant le pied de page", () => {
    measureGrid(area(1000, 800, 40));
    expect(windowGrid.columns).toBeGreaterThan(0);
    expect(windowGrid.rows).toBeGreaterThan(0);
    const { columns, rows } = { ...windowGrid };
    measureGrid(area(1000, 800, 400));
    expect(windowGrid.rows).toBeLessThan(rows);
    expect(windowGrid.columns).toBe(columns);
  });

  it("lit l'écart et la case du thème, avec des valeurs de repli", () => {
    const metrics = tileMetrics();
    expect(metrics.gap).toBe(12);
    expect(metrics.unit).toBeGreaterThan(0);
  });
});

describe("taille de fenêtre d'un format", () => {
  const around = { width: 300, height: 200 };
  const metrics = { unit: 100, gap: 10 };

  it("ajoute les cases du format autour de la place réservée", () => {
    const size = windowSizeFor("medium", around, metrics);
    expect(size.shape).toEqual(WINDOW_PRESETS.medium);
    expect(size.width).toBeGreaterThan(around.width);
    expect(size.height).toBeGreaterThan(around.height);
  });

  it("retire des colonnes puis des lignes pour rester dans l'écran", () => {
    const size = windowSizeFor("large", around, metrics, 1000, 1000);
    expect(size.width).toBeLessThanOrEqual(1000);
    expect(size.height).toBeLessThanOrEqual(1000);
    expect(size.shape.columns).toBeLessThan(WINDOW_PRESETS.large.columns);
    expect(size.shape.rows).toBeLessThan(WINDOW_PRESETS.large.rows);
  });

  it("garde au moins deux colonnes et une ligne", () => {
    const size = windowSizeFor("large", around, metrics, 1, 1);
    expect(size.shape).toEqual({ columns: 2, rows: 1 });
  });
});

describe("applyWindowPreset", () => {
  let window: { setResizable: ReturnType<typeof vi.fn>; setSize: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    window = { setResizable: vi.fn(async () => {}), setSize: vi.fn(async () => {}) };
    vi.mocked(getCurrentWindow).mockReturnValue(window as never);
  });

  it("libère la taille quand le format est personnalisé", async () => {
    await applyWindowPreset("custom", area(800, 600));
    expect(window.setResizable).toHaveBeenCalledWith(true);
    expect(window.setSize).not.toHaveBeenCalled();
  });

  it("fixe la taille d'un format prédéfini et bloque le redimensionnement", async () => {
    await applyWindowPreset("small", area(800, 600));
    expect(window.setSize).toHaveBeenCalledTimes(1);
    expect(window.setResizable).toHaveBeenCalledWith(false);
  });

  it("n'échoue pas si la fenêtre refuse la taille", async () => {
    window.setSize.mockRejectedValue(new Error("refusé"));
    await expect(applyWindowPreset("medium", area(800, 600))).resolves.toBeUndefined();
  });
});
