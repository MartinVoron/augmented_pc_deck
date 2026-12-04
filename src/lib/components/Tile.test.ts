import { render, screen } from "@testing-library/svelte";
import { Timer } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import Tile from "./Tile.svelte";

const content = createRawSnippet(() => ({ render: () => "<p>25:00</p>" }));

describe("Tile", () => {
  it("affiche le contenu sans titre ni logo", () => {
    const { container } = render(Tile, { title: "Minuteurs", icon: Timer, children: content });

    expect(screen.getByText("25:00")).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(container.querySelector("svg")).toBeNull();
    // Le nom reste annoncé aux lecteurs d'écran.
    expect(screen.getByRole("region", { name: "Minuteurs" })).toBeTruthy();
  });

  it("affiche le titre et le logo quand l'en-tête est demandé (mode édition)", () => {
    const { container } = render(Tile, {
      title: "Minuteurs",
      icon: Timer,
      showHeader: true,
      children: content,
    });

    expect(screen.getByRole("heading", { name: "Minuteurs" })).toBeTruthy();
    expect(container.querySelector("header svg")).toBeTruthy();
  });

  it.each([
    ["4x4", "1x1", "span 4", "span 4"],
    ["8x4", "2x1", "span 8", "span 4"],
    ["8x8", "2x2", "span 8", "span 8"],
  ] as const)("occupe la bonne place pour la taille %s", (size, look, columns, rows) => {
    render(Tile, { title: "Musique", size });

    const tile = screen.getByRole("region", { name: "Musique" });
    expect(tile.dataset.size).toBe(look);
    expect(tile.style.gridColumn).toBe(columns);
    expect(tile.style.gridRow).toBe(rows);
  });

  it("est une tuile 1×1 par défaut", () => {
    render(Tile, { title: "GitHub" });

    expect(screen.getByRole("region", { name: "GitHub" }).dataset.size).toBe("1x1");
  });
});
