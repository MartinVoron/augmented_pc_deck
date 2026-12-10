import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import ScriptsTile from "./ScriptsTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const scripts = [
  { id: "s-1", name: "Sauvegarde", command: "C:\\Scripts\\sauvegarde.bat", args: "--complet" },
  { id: "s-2", name: "Git", command: "git", args: "" },
];
const tile: TileConfig = {
  id: "scripts-1",
  kind: "scripts",
  title: "Scripts",
  size: "8x8",
  scripts,
};

let backend: FakeBackend;

describe("ScriptsTile", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("propose d'ajouter un script quand la tuile est vide", async () => {
    render(ScriptsTile, { tile: { ...tile, scripts: [] } });
    await fireEvent.click(screen.getByRole("button", { name: /Ajouter un script/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("lance le script au clic", async () => {
    render(ScriptsTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: /Sauvegarde/ }));
    expect(backend.callsTo("scripts_run")).toContainEqual({
      program: "C:\\Scripts\\sauvegarde.bat",
      args: "--complet",
    });
  });

  it("affiche l'erreur de lancement, avec un conseil si le fichier est introuvable", async () => {
    backend = useFakeBackend(
      { scripts_run: () => fail("not_found", "Fichier introuvable") },
      onePage([tile]),
    );
    await loadSettings();
    render(ScriptsTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: /Git/ }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Fichier introuvable. Modifiez ou supprimez ce script.",
    );
  });
});
