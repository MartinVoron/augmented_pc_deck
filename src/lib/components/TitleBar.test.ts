import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DockEdge } from "../dock";
import { loadSettings, settings } from "../modules/settings/state.svelte";
import type { FakeBackend } from "../testing/fakeBackend";
import { defaultConfig } from "../testing/fakeBackend";
import { useFakeBackend } from "../testing/vitest";
import TitleBar from "./TitleBar.svelte";

// Fausse fenêtre Tauri : on vérifie seulement quelle action est demandée.
const { fakeWindow } = vi.hoisted(() => ({
  fakeWindow: {
    close: vi.fn(() => Promise.resolve()),
  },
}));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => fakeWindow }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

describe("TitleBar", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    backend = useFakeBackend();
    await loadSettings();
  });

  /** Recharge la configuration avec `lastDock` donné (absent si `undefined`). */
  async function withLastDock(lastDock: DockEdge | undefined) {
    const window = { ...defaultConfig().window, lastDock };
    if (lastDock === undefined) delete window.lastDock;
    backend = useFakeBackend({}, { window });
    await loadSettings();
  }

  it("affiche le titre dans une zone qui permet de déplacer la fenêtre", () => {
    render(TitleBar);

    const title = screen.getByText("Augmented PC Deck");
    expect(title.hasAttribute("data-tauri-drag-region")).toBe(true);
    expect(screen.getByRole("banner").hasAttribute("data-tauri-drag-region")).toBe(true);
  });

  it("garde deux ronds en haut à droite, le rouge dans le coin", () => {
    render(TitleBar);

    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Revenir en encoche (à gauche)",
      "Fermer (masquer dans la zone de notification)",
    ]);
  });

  it("n'a plus de rond vert ni de bouton d'ancrage à part", () => {
    render(TitleBar);

    expect(screen.queryByRole("button", { name: "Agrandir" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Réduire" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ancrer/ })).toBeNull();
  });

  it("garde des ronds pleins, sans symbole à afficher au survol", () => {
    render(TitleBar);

    for (const name of [/Revenir en encoche/, /Fermer/]) {
      expect(screen.getByRole("button", { name }).childElementCount).toBe(0);
    }
  });

  it("ferme la fenêtre avec le rond rouge", async () => {
    render(TitleBar);

    await fireEvent.click(screen.getByRole("button", { name: /Fermer/ }));

    expect(fakeWindow.close).toHaveBeenCalled();
  });

  it("revient en encoche à gauche par défaut, sans dernier bord dans la configuration", async () => {
    await withLastDock(undefined);
    render(TitleBar);

    const button = screen.getByRole("button", { name: "Revenir en encoche (à gauche)" });
    expect(button.getAttribute("title")).toBe("Revenir en encoche");
    await fireEvent.click(button);

    await vi.waitFor(() => expect(backend.config.window.dock).toBe("left"));
  });

  it.each([
    ["top", "en haut"],
    ["bottom", "en bas"],
    ["right", "à droite"],
  ] as const)("revient en encoche au dernier bord utilisé : %s", async (edge, name) => {
    await withLastDock(edge);
    render(TitleBar);

    const button = screen.getByRole("button", { name: `Revenir en encoche (${name})` });
    expect(button.getAttribute("data-edge")).toBe(edge);
    await fireEvent.click(button);

    await vi.waitFor(() => expect(backend.config.window.dock).toBe(edge));
  });

  it("suit le bord choisi ailleurs, par exemple dans les paramètres", async () => {
    render(TitleBar);
    expect(screen.getByRole("button", { name: /à gauche/ })).toBeTruthy();

    settings.config!.window.lastDock = "bottom";

    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Revenir en encoche (en bas)" })).toBeTruthy(),
    );
  });
});
