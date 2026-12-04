import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings } from "../settings/state.svelte";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import CityDialog from "./CityDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const bayeux = { name: "Bayeux", latitude: 49.27, longitude: -0.7, detail: "Normandie, France" };

describe("CityDialog", () => {
  beforeEach(async () => {
    backend = useFakeBackend(
      { weather_search: ({ name }) => (name === "Bayeux" ? [bayeux] : []) },
      onePage([{ id: "weather-1", kind: "weather", title: "Météo", size: "8x4" }]),
    );
    await loadSettings();
  });

  it("affiche Caen par défaut, cherche une ville et l'enregistre", async () => {
    const onclose = vi.fn();
    render(CityDialog, { tileId: "weather-1", onclose });
    expect(screen.getByText("Caen")).toBeTruthy();

    await fireEvent.input(screen.getByLabelText("Nom de la ville"), {
      target: { value: "Bayeux" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    await fireEvent.click(await screen.findByRole("button", { name: /Bayeux/ }));

    await vi.waitFor(() => expect(onclose).toHaveBeenCalled());
    expect(backend.config.layout.pages[0].tiles[0].location).toEqual(bayeux);
  });

  it("dit quand aucune ville n'est trouvée", async () => {
    render(CityDialog, { tileId: "weather-1", onclose: () => {} });
    await fireEvent.input(screen.getByLabelText("Nom de la ville"), {
      target: { value: "Zzzz" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    expect(await screen.findByText(/Aucune ville trouvée/)).toBeTruthy();
  });
});
