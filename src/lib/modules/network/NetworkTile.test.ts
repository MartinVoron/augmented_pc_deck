import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import NetworkTile from "./NetworkTile.svelte";

const tile: TileConfig = { id: "network-1", kind: "network", title: "Réseau", size: "4x4" };

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

describe("NetworkTile", () => {
  beforeEach(() => {
    backend = useFakeBackend({
      network_totals: { received: 0, transmitted: 0 },
      network_latency: 23,
    });
  });

  it("affiche la latence et les deux débits", async () => {
    render(NetworkTile, { props: { tile } });

    expect(await screen.findByText("23 ms")).toBeTruthy();
    expect(screen.getByText("Latence")).toBeTruthy();
    expect(screen.getByText("Réception")).toBeTruthy();
    expect(screen.getByText("Émission")).toBeTruthy();
  });

  it("dit hors ligne quand la connexion de test échoue", async () => {
    backend.set("network_latency", null);
    render(NetworkTile, { props: { tile } });

    expect(await screen.findByText("Hors ligne")).toBeTruthy();
  });

  it("affiche un message si la mesure échoue", async () => {
    backend.set("network_totals", fail("other", "compteurs indisponibles"));
    render(NetworkTile, { props: { tile } });

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "compteurs indisponibles",
    );
  });
});
