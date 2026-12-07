import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import { useFakeBackend } from "../../testing/vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import type { Quote } from ".";
import BourseTile from "./BourseTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const tile: TileConfig = { id: "bourse-1", kind: "bourse", title: "Cours", size: "4x2" };
const quotes: Quote[] = [
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    price: 231.12,
    changePercent: 1.5,
    currency: "USD",
    error: null,
  },
  {
    symbol: "XXXX",
    name: "",
    price: null,
    changePercent: null,
    currency: "",
    error: "introuvable",
  },
];

describe("BourseTile", () => {
  beforeEach(() => {
    backend = useFakeBackend({ bourse_quotes: quotes });
  });

  it("demande les symboles par défaut et affiche prix et variation", async () => {
    render(BourseTile, { tile });
    expect(await screen.findByText("AAPL")).toBeTruthy();
    expect(screen.getByText("+1,50 %")).toBeTruthy();
    expect(backend.callsTo("bourse_quotes")[0]).toEqual({
      symbols: ["BTC-USD", "ETH-USD", "AAPL", "MSFT"],
    });
  });

  it("n'interrompt pas la liste quand un symbole est indisponible", async () => {
    render(BourseTile, { tile: { ...tile, symbols: ["AAPL", "XXXX"] } });
    expect(await screen.findByText("Indisponible")).toBeTruthy();
    expect(screen.getByText("AAPL")).toBeTruthy();
  });
});
