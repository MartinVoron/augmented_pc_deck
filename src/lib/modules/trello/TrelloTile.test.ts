import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clampRefreshMinutes, type TrelloCards } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import TrelloTile from "./TrelloTile.svelte";

import { type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const cards: TrelloCards = {
  total: 1,
  cards: [
    {
      name: "Refaire la page des paramètres",
      board: "Augmented PC Deck",
      url: "https://trello.com/c/abc",
      due: new Date(Date.now() + 86_400_000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
};

function tile(size: TileConfig["size"]): TileConfig {
  return { id: "trello-1", kind: "trello", title: "Tickets assignés", size };
}

beforeEach(() => {
  backend = useFakeBackend({ trello_cards: cards });
});

describe("fonctions", () => {
  it("garde l'intervalle dans les limites", () => {
    expect(clampRefreshMinutes(undefined)).toBe(5);
    expect(clampRefreshMinutes(0)).toBe(5);
    expect(clampRefreshMinutes(120)).toBe(60);
  });
});

describe("TrelloTile", () => {
  it("affiche le nombre de tickets et les cartes", async () => {
    render(TrelloTile, { tile: tile("8x8") });

    expect(await screen.findByText("Refaire la page des paramètres")).toBeTruthy();
    expect(screen.getByText("Augmented PC Deck")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(backend.callsTo("trello_cards")).not.toHaveLength(0);
  });

  it("affiche seulement le nombre en 1×1", async () => {
    render(TrelloTile, { tile: tile("4x4") });

    expect(await screen.findByText("ticket")).toBeTruthy();
    expect(screen.queryByText("Refaire la page des paramètres")).toBeNull();
  });
});
