import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import FeedsDialog from "./FeedsDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const tile: TileConfig = {
  id: "rss-1",
  kind: "rss",
  title: "Flux",
  size: "8x8",
  feeds: ["https://a.fr/rss"],
};

let backend: FakeBackend;

describe("FeedsDialog", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("affiche les adresses actuelles", () => {
    render(FeedsDialog, { tileId: "rss-1", onclose: () => {} });
    const field = screen.getByRole("textbox", { name: "Adresses des flux" }) as HTMLTextAreaElement;
    expect(field.value).toBe("https://a.fr/rss");
  });

  it("enregistre les adresses valides sans doublon et ferme", async () => {
    const onclose = vi.fn();
    render(FeedsDialog, { tileId: "rss-1", onclose });
    const field = screen.getByRole("textbox", { name: "Adresses des flux" });
    await fireEvent.input(field, {
      target: { value: "https://a.fr/rss\n\nhttps://c.fr/feed\nhttps://a.fr/rss" },
    });
    await fireEvent.submit(field.closest("form") as HTMLFormElement);

    await vi.waitFor(() => expect(onclose).toHaveBeenCalled());
    expect(backend.config.layout.pages[0].tiles[0].feeds).toEqual([
      "https://a.fr/rss",
      "https://c.fr/feed",
    ]);
  });

  it("refuse les adresses qui ne sont pas https", async () => {
    const onclose = vi.fn();
    render(FeedsDialog, { tileId: "rss-1", onclose });
    const field = screen.getByRole("textbox", { name: "Adresses des flux" });
    await fireEvent.input(field, { target: { value: "http://mauvais.fr/rss" } });
    await fireEvent.submit(field.closest("form") as HTMLFormElement);

    expect((await screen.findByRole("alert")).textContent).toContain("http://mauvais.fr/rss");
    expect(onclose).not.toHaveBeenCalled();
  });
});
