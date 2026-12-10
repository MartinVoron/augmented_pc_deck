import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import { fail } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import ApiTile from "./ApiTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const base: TileConfig = {
  id: "api-1",
  kind: "api",
  title: "API",
  size: "8x8",
  apiUrl: "https://exemple.fr/api/meteo",
  apiPath: "main.temp",
  apiLabel: "Température",
};

describe("ApiTile", () => {
  beforeEach(() => {
    useFakeBackend({ api_fetch: { main: { temp: 21.456, pluie: false } } });
  });

  it("affiche la valeur au chemin indiqué avec son libellé", async () => {
    render(ApiTile, { tile: base });
    expect(await screen.findByText("Température")).toBeTruthy();
    expect(screen.getByText("21,46")).toBeTruthy();
  });

  it("formate les booléens en Oui ou Non", async () => {
    render(ApiTile, { tile: { ...base, apiPath: "main.pluie" } });
    expect(await screen.findByText("Non")).toBeTruthy();
  });

  it("nomme la tuile d'après l'hôte quand il n'y a pas de libellé", async () => {
    render(ApiTile, { tile: { ...base, apiLabel: "", apiPath: "main" } });
    expect(await screen.findByText("exemple.fr")).toBeTruthy();
    expect(screen.getByText(/"temp":21.456/)).toBeTruthy();
  });

  it("signale un chemin qui n'existe pas dans la réponse", async () => {
    render(ApiTile, { tile: { ...base, apiPath: "main.absent" } });
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Chemin introuvable : main.absent",
    );
  });

  it("demande d'ajouter une adresse quand il n'y en a pas", () => {
    render(ApiTile, { tile: { ...base, apiUrl: undefined } });
    expect(screen.getByText(/Aucune adresse/)).toBeTruthy();
  });

  it("affiche l'erreur de l'appel", async () => {
    useFakeBackend({ api_fetch: () => fail("network", "Serveur injoignable") });
    render(ApiTile, { tile: base });
    expect((await screen.findByRole("alert")).textContent).toContain("Serveur injoignable");
  });
});
