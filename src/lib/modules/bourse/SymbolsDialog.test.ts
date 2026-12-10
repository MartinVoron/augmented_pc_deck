import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import { MAX_SYMBOLS } from ".";
import SymbolsDialog from "./SymbolsDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const tile: TileConfig = {
  id: "bourse-1",
  kind: "bourse",
  title: "Cours",
  size: "8x8",
  symbols: ["AAPL"],
};

let backend: FakeBackend;

function field() {
  return screen.getByRole("textbox", { name: "Symboles suivis" }) as HTMLTextAreaElement;
}

async function submit(value: string) {
  await fireEvent.input(field(), { target: { value } });
  await fireEvent.submit(field().closest("form") as HTMLFormElement);
}

describe("SymbolsDialog", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("affiche les symboles actuels, un par ligne", () => {
    render(SymbolsDialog, { tileId: "bourse-1", onclose: () => {} });
    expect(field().value).toBe("AAPL");
  });

  it("enregistre la liste et ferme", async () => {
    const onclose = vi.fn();
    render(SymbolsDialog, { tileId: "bourse-1", onclose });
    await submit("msft\nBTC-USD\n\nmsft");
    await vi.waitFor(() => expect(onclose).toHaveBeenCalled());
    expect(backend.config.layout.pages[0].tiles[0].symbols).toEqual(["MSFT", "BTC-USD"]);
  });

  it("refuse les symboles invalides", async () => {
    const onclose = vi.fn();
    render(SymbolsDialog, { tileId: "bourse-1", onclose });
    await submit("AAPL\n!!!");
    expect((await screen.findByRole("alert")).textContent).toContain("!!!");
    expect(onclose).not.toHaveBeenCalled();
  });

  it("refuse une liste trop longue", async () => {
    render(SymbolsDialog, { tileId: "bourse-1", onclose: () => {} });
    const many = Array.from({ length: MAX_SYMBOLS + 2 }, (_, i) => `S${i}`).join("\n");
    await submit(many);
    expect((await screen.findByRole("alert")).textContent).toContain(`${MAX_SYMBOLS} symboles`);
  });

  it("refuse une liste vide", async () => {
    render(SymbolsDialog, { tileId: "bourse-1", onclose: () => {} });
    await submit("   \n  ");
    expect((await screen.findByRole("alert")).textContent).toContain("au moins un symbole");
  });
});
