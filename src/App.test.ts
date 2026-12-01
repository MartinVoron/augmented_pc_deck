import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.svelte";
import { DEFAULT_PAGES } from "./lib/grid/defaultLayout";
import { fail } from "./lib/testing/fakeBackend";
import { useFakeBackend } from "./lib/testing/vitest";
import { closeSettings } from "./lib/navigation/settingsScreen.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const layout = { pages: DEFAULT_PAGES };

describe("App", () => {
  beforeEach(() => {
    // L'état de l'écran des paramètres vit dans un module : il survit d'un test à l'autre.
    closeSettings();
    useFakeBackend({}, { layout });
  });

  it("affiche une tuile par élément de la disposition enregistrée", async () => {
    render(App);
    await screen.findByText("Augmented PC Deck 0.1.0");

    for (const tile of DEFAULT_PAGES[0].tiles) {
      expect(screen.getByRole("region", { name: tile.title })).toBeTruthy();
    }
  });

  it("affiche la version renvoyée par le Rust", async () => {
    render(App);

    expect(await screen.findByText("Augmented PC Deck 0.1.0")).toBeTruthy();
  });

  it("ouvre l'écran des paramètres", async () => {
    render(App);
    await screen.findByText("Augmented PC Deck 0.1.0");

    await fireEvent.click(screen.getByRole("button", { name: "Ouvrir les paramètres" }));

    expect(screen.getByRole("heading", { name: "Paramètres" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Afficher les notifications" })).toBeTruthy();
  });

  it("affiche un message clair si le Rust ne répond pas", async () => {
    const down = fail("other", "pas de réponse");
    useFakeBackend({ settings_get: down, app_version: down });

    render(App);

    expect(await screen.findByText(/pas joignable : pas de réponse/)).toBeTruthy();
  });

  it("devient une encoche quand la fenêtre est ancrée", async () => {
    useFakeBackend({ dock_status: { edge: "bottom", expanded: false } }, { layout });

    render(App);

    await vi.waitFor(() =>
      expect(document.querySelector(".dock[data-edge='bottom']")).toBeTruthy(),
    );
    expect(document.documentElement.hasAttribute("data-docked")).toBe(true);
    expect(screen.queryByRole("button", { name: "Ouvrir les paramètres" })).toBeNull();
  });
});
