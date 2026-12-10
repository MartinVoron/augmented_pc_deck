import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import SuiviTile from "./SuiviTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const tile: TileConfig = {
  id: "suivi-1",
  kind: "suivi",
  title: "Temps",
  size: "8x8",
  projects: [
    { id: "projet-1", name: "Deck", totalMs: 60_000 },
    { id: "projet-2", name: "Site", totalMs: 0 },
  ],
  tracking: null,
};

let backend: FakeBackend;

function savedTile() {
  return backend.config.layout.pages[0].tiles[0];
}

describe("SuiviTile", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("affiche le total et les projets", () => {
    render(SuiviTile, { tile });
    expect(screen.getByText("Total : 1 min")).toBeTruthy();
    expect(screen.getByText("Deck")).toBeTruthy();
    expect(screen.getByText("Site")).toBeTruthy();
  });

  it("affiche un message quand il n'y a aucun projet", () => {
    render(SuiviTile, { tile: { ...tile, projects: [] } });
    expect(screen.getByText("Aucun projet")).toBeTruthy();
  });

  it("démarre le suivi d'un projet", async () => {
    render(SuiviTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Démarrer Site" }));
    expect(savedTile()?.tracking?.projectId).toBe("projet-2");
  });

  it("arrête le suivi du projet en cours", async () => {
    const running = { ...tile, tracking: { projectId: "projet-1", startedAt: Date.now() } };
    backend = useFakeBackend({}, onePage([running]));
    await loadSettings();
    render(SuiviTile, { tile: running });
    const stop = screen.getByRole("button", { name: "Arrêter Deck" });
    expect(stop.getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(stop);
    expect(savedTile()?.tracking).toBeNull();
  });

  it("ajoute un projet puis vide le champ", async () => {
    render(SuiviTile, { tile });
    const input = screen.getByRole("textbox", { name: "Nouveau projet" });
    await fireEvent.input(input, { target: { value: "  Blog " } });
    await fireEvent.submit(input);

    expect(savedTile()?.projects?.at(-1)?.name).toBe("Blog");
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("ignore un nom vide : le bouton d'ajout est désactivé", async () => {
    render(SuiviTile, { tile });
    const input = screen.getByRole("textbox", { name: "Nouveau projet" });
    await fireEvent.input(input, { target: { value: "   " } });
    expect(
      (screen.getByRole("button", { name: "Ajouter le projet" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("renomme un projet avec Entrée", async () => {
    render(SuiviTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Renommer Deck" }));
    const edit = await screen.findByRole("textbox", { name: "Nom du projet" });
    await fireEvent.input(edit, { target: { value: "Deck v2" } });
    await fireEvent.keyDown(edit, { key: "Enter" });

    expect(savedTile()?.projects?.[0].name).toBe("Deck v2");
  });

  it("annule le renommage avec Échap sans rien enregistrer", async () => {
    render(SuiviTile, { tile });
    await fireEvent.dblClick(screen.getByText("Deck"));
    const edit = await screen.findByRole("textbox", { name: "Nom du projet" });
    await fireEvent.input(edit, { target: { value: "Autre" } });
    await fireEvent.keyDown(edit, { key: "Escape" });

    expect(screen.queryByRole("textbox", { name: "Nom du projet" })).toBeNull();
    expect(backend.callsTo("config_save").length).toBe(0);
  });

  it("supprime un projet", async () => {
    render(SuiviTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Deck" }));
    expect(savedTile()?.projects?.map((p) => p.name)).toEqual(["Site"]);
  });
});
