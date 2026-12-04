import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import GraphsEditOptions from "./GraphsEditOptions.svelte";

const updateTile = vi.fn();
vi.mock("../../grid/state", () => ({ updateTile: (...args: unknown[]) => updateTile(...args) }));

const tile: TileConfig = { id: "graphs-1", kind: "graphs", title: "Graphiques", size: "8x8" };

describe("GraphsEditOptions", () => {
  it("coche toutes les mesures par défaut", () => {
    render(GraphsEditOptions, { props: { tile } });

    for (const name of ["Mémoire", "Processeur", "GPU", "Disque le plus chargé"]) {
      expect(screen.getByRole("checkbox", { name })).toHaveProperty("checked", true);
    }
  });

  it("retire une mesure et garde l'ordre d'affichage", async () => {
    updateTile.mockClear();
    render(GraphsEditOptions, { props: { tile } });

    await fireEvent.click(screen.getByRole("checkbox", { name: "Mémoire" }));

    expect(updateTile).toHaveBeenCalledTimes(1);
    const apply = updateTile.mock.calls[0][1] as (t: TileConfig) => void;
    const changed = { ...tile };
    apply(changed);
    expect(changed.metrics).toEqual(["cpu", "gpu", "disk"]);
  });

  it("ne laisse pas décocher la dernière mesure", () => {
    render(GraphsEditOptions, { props: { tile: { ...tile, metrics: ["gpu"] } } });

    expect(screen.getByRole("checkbox", { name: "GPU" })).toHaveProperty("disabled", true);
  });
});
