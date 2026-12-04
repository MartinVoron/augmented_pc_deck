import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isUrl } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import LauncherTile from "./LauncherTile.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({ onDragDropEvent: () => Promise.resolve(() => {}) }),
}));

let backend: FakeBackend;

const tile: TileConfig = {
  id: "launcher-1",
  kind: "launcher",
  title: "Raccourcis",
  size: "8x4",
  shortcuts: [
    { id: "s1", name: "Bloc-notes", target: "C:\\Windows\\notepad.exe", args: "notes.txt" },
    { id: "s2", name: "Ancien jeu", target: "D:\\Jeux\\parti.exe" },
  ],
};

describe("LauncherTile", () => {
  beforeEach(() => {
    backend = useFakeBackend({
      launcher_launch: ({ target }) =>
        target.includes("parti")
          ? fail("not_found", "« D:\\Jeux\\parti.exe » est introuvable")
          : undefined,
    });
  });

  it("lance la cible avec ses arguments", async () => {
    render(LauncherTile, { tile });

    await fireEvent.click(screen.getByRole("button", { name: "Bloc-notes" }));

    expect(backend.callsTo("launcher_launch")).toContainEqual({
      target: "C:\\Windows\\notepad.exe",
      args: "notes.txt",
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("affiche un message clair si la cible n'existe plus", async () => {
    render(LauncherTile, { tile });

    await fireEvent.click(screen.getByRole("button", { name: "Ancien jeu" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "« D:\\Jeux\\parti.exe » est introuvable. Modifiez ou supprimez ce raccourci.",
    );
  });

  it("propose d'ajouter un raccourci quand la tuile est vide", async () => {
    render(LauncherTile, { tile: { ...tile, shortcuts: [] } });

    expect(screen.getByText(/Aucun raccourci pour l'instant/)).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Ajouter un raccourci" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("reconnaît les URL sans confondre une lettre de lecteur", () => {
    expect(isUrl("https://github.com")).toBe(true);
    expect(isUrl("spotify:album:1")).toBe(true);
    expect(isUrl("C:\\Windows")).toBe(false);
  });
});
