import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import NotesTile from "./NotesTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const tile: TileConfig = { id: "notes-1", kind: "notes", title: "Bloc-notes", size: "4x4" };

let backend: FakeBackend;

describe("NotesTile", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("affiche le texte enregistré", async () => {
    render(NotesTile, { tile: { ...tile, note: "Acheter du pain" } });
    await vi.waitFor(() => {
      expect(
        (screen.getByRole("textbox", { name: "Texte du bloc-notes" }) as HTMLTextAreaElement).value,
      ).toBe("Acheter du pain");
    });
  });

  it("enregistre le texte à la sortie de la zone", async () => {
    render(NotesTile, { tile });
    const area = screen.getByRole("textbox", { name: "Texte du bloc-notes" });
    await fireEvent.input(area, { target: { value: "Idée à creuser" } });
    await fireEvent.blur(area);

    await vi.waitFor(() => {
      expect(backend.config.layout.pages[0].tiles[0].note).toBe("Idée à creuser");
    });
  });
});
