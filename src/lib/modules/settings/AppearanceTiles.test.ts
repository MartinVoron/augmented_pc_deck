import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import AppearanceTiles from "./AppearanceTiles.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const clock: TileConfig = { id: "clock-1", kind: "clock", title: "Horloge", size: "4x4" };

let backend: FakeBackend;

async function setup(
  pages: unknown[],
  appearance: Record<string, unknown> = { theme: "dark", blur: 100 },
) {
  backend = useFakeBackend({}, { layout: { pages } as never, appearance } as never);
  await loadSettings();
  return render(AppearanceTiles);
}

describe("AppearanceTiles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("règle l'opacité des tuiles", async () => {
    await setup([{ id: "a", name: "Accueil", home: true, tiles: [clock] }]);
    await fireEvent.change(screen.getByRole("slider", { name: "Opacité des tuiles" }), {
      target: { value: "60" },
    });
    await vi.waitFor(() => expect(backend.config.appearance!.custom?.tiles?.opacity).toBe(60));
  });

  it("choisit le style des tuiles de l'application et de l'encoche", async () => {
    await setup([{ id: "a", name: "Accueil", home: true, tiles: [clock] }]);
    const group = screen.getAllByRole("group")[0];
    await fireEvent.click(group.querySelectorAll("button")[2]);
    await vi.waitFor(() => expect(backend.config.appearance!.custom?.tiles).toBeDefined());
  });

  it("donne une couleur propre à une tuile, puis la retire", async () => {
    await setup([{ id: "a", name: "Accueil", home: true, tiles: [clock] }]);
    await fireEvent.change(screen.getByLabelText("Couleur : Horloge (Accueil)"), {
      target: { value: "#336699" },
    });
    await vi.waitFor(() => expect(backend.config.layout.pages[0].tiles[0].color).toBe("#336699"));

    await vi.waitFor(() => expect(backend.config.layout.pages[0].tiles[0].color).toBe("#336699"));
    await fireEvent.click(screen.getAllByRole("button", { name: "Défaut" })[0]);
    await vi.waitFor(() => expect(backend.config.layout.pages[0].tiles[0].color).toBeUndefined());
  });

  it("indique une page sans tuile", async () => {
    await setup([
      { id: "a", name: "Accueil", home: true, tiles: [clock] },
      { id: "b", name: "Vide", tiles: [] },
    ]);
    expect(screen.getByText("Aucune tuile sur cette page.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Accueil/ })).toBeTruthy();
  });

  it("remet toutes les tuiles à l'apparence du thème", async () => {
    await setup(
      [{ id: "a", name: "Accueil", home: true, tiles: [{ ...clock, color: "#123456" }] }],
      { theme: "dark", blur: 100, custom: { tiles: { opacity: 50 } } },
    );
    await fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    await vi.waitFor(() => expect(backend.config.layout.pages[0].tiles[0].color).toBeUndefined());
    expect(backend.config.appearance!.custom?.tiles).toBeUndefined();
  });
});
