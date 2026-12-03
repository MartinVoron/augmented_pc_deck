import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import GraphsTile from "./GraphsTile.svelte";

const tile: TileConfig = {
  id: "graphs-1",
  kind: "graphs",
  title: "Graphiques système",
  size: "2x2",
};

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const GO = 1024 ** 3;

let backend: FakeBackend;

describe("GraphsTile", () => {
  beforeEach(() => {
    backend = useFakeBackend({
      processes_usage: {
        cpu: 23.4,
        memoryUsed: 8 * GO,
        memoryTotal: 16 * GO,
        disks: [
          { name: "C:", used: 100 * GO, total: 500 * GO },
          { name: "D:", used: 900 * GO, total: 1000 * GO },
        ],
      },
      graphs_gpu: { name: "Pilote test", usage: 61, memoryUsed: GO, memoryTotal: 8 * GO },
    });
  });

  it("affiche le processeur, la mémoire, le GPU et le disque le plus chargé", async () => {
    const { container } = render(GraphsTile, { props: { tile } });

    expect(await screen.findByText("Processeur")).toBeTruthy();
    expect(screen.getByText("23 %")).toBeTruthy();
    expect(screen.getByText("50 %")).toBeTruthy();
    expect(screen.getByText("61 %")).toBeTruthy();
    expect(screen.getByText("Disque D:")).toBeTruthy();
    expect(screen.getByText("90 %")).toBeTruthy();
    expect(container.querySelectorAll("polyline")).toHaveLength(4);
  });

  it("n'affiche que les mesures choisies", async () => {
    const { container } = render(GraphsTile, {
      props: { tile: { ...tile, metrics: ["gpu", "cpu"] } },
    });

    expect(await screen.findByText("Processeur")).toBeTruthy();
    expect(screen.queryByText("Mémoire")).toBeNull();
    expect(screen.queryByText("Disque D:")).toBeNull();
    expect(container.querySelectorAll("polyline")).toHaveLength(2);
  });

  it("montre le GPU comme indisponible sans pilote lisible", async () => {
    backend.set("graphs_gpu", null);
    render(GraphsTile, { props: { tile } });

    expect(await screen.findByText("Indisponible")).toBeTruthy();
  });

  it("affiche un message si la mesure échoue", async () => {
    backend.set("processes_usage", fail("other", "mesures indisponibles"));
    render(GraphsTile, { props: { tile } });

    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "mesures indisponibles");
  });
});
