import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import ApiDialog from "./ApiDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const tile: TileConfig = {
  id: "api-1",
  kind: "api",
  title: "API",
  size: "8x8",
  apiUrl: "https://exemple.fr/api",
  apiPath: "a",
  apiLabel: "Mesure",
};

let backend: FakeBackend;

function field(name: string) {
  return screen.getByRole("textbox", { name }) as HTMLInputElement;
}

describe("ApiDialog", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("affiche les valeurs actuelles", () => {
    render(ApiDialog, { tileId: "api-1", onclose: () => {} });
    expect(field("Adresse").value).toBe("https://exemple.fr/api");
    expect(field("Chemin").value).toBe("a");
    expect(field("Libellé (facultatif)").value).toBe("Mesure");
  });

  it("enregistre les nouvelles valeurs et ferme", async () => {
    const onclose = vi.fn();
    render(ApiDialog, { tileId: "api-1", onclose });
    await fireEvent.input(field("Chemin"), { target: { value: " b.c " } });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await vi.waitFor(() => expect(onclose).toHaveBeenCalled());
    const saved = backend.config.layout.pages[0].tiles[0];
    expect(saved).toMatchObject({
      apiUrl: "https://exemple.fr/api",
      apiPath: "b.c",
      apiLabel: "Mesure",
    });
  });

  it("refuse une adresse qui n'est pas https", async () => {
    const onclose = vi.fn();
    render(ApiDialog, { tileId: "api-1", onclose });
    await fireEvent.input(field("Adresse"), { target: { value: "http://exemple.fr" } });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect((await screen.findByRole("alert")).textContent).toContain("https://");
    expect(onclose).not.toHaveBeenCalled();
  });

  it("refuse un chemin avec un morceau vide", async () => {
    render(ApiDialog, { tileId: "api-1", onclose: () => {} });
    await fireEvent.input(field("Chemin"), { target: { value: "a..b" } });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect((await screen.findByRole("alert")).textContent).toContain("morceau vide");
  });
});
