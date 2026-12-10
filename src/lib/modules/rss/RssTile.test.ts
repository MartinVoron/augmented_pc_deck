import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import type { Feed } from ".";
import RssTile from "./RssTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const urls = ["https://a.fr/rss", "https://b.fr/rss"];
const tile: TileConfig = { id: "rss-1", kind: "rss", title: "Flux", size: "8x8", feeds: urls };

const feeds: Feed[] = [
  {
    url: "https://a.fr/rss",
    title: "Site A",
    error: null,
    items: [
      { title: "Ancien", link: "https://a.fr/1", published: "2026-12-01T10:00:00Z" },
      { title: "Récent", link: "https://a.fr/2", published: "2026-12-09T10:00:00Z" },
    ],
  },
  {
    url: "https://b.fr/rss",
    title: "Site B",
    error: "Délai dépassé",
    items: [],
  },
];

let backend: FakeBackend;

describe("RssTile", () => {
  beforeEach(async () => {
    backend = useFakeBackend({ rss_fetch: feeds }, onePage([tile]));
    await loadSettings();
  });

  it("affiche les articles du plus récent au plus ancien", async () => {
    render(RssTile, { tile });
    const titles = (await screen.findAllByText(/Récent|Ancien/)).map((el) => el.textContent);
    expect(titles).toEqual(["Récent", "Ancien"]);
    expect(backend.callsTo("rss_fetch")).toEqual([{ urls }]);
  });

  it("signale un flux en erreur", async () => {
    render(RssTile, { tile });
    expect(await screen.findByText("Délai dépassé")).toBeTruthy();
  });

  it("ouvre un article dans le navigateur", async () => {
    render(RssTile, { tile });
    await fireEvent.click(await screen.findByRole("button", { name: /Récent/ }));
    expect(backend.callsTo("launcher_launch")).toEqual([{ target: "https://a.fr/2", args: "" }]);
  });

  it("indique qu'il n'y a aucun flux sans adresse", () => {
    render(RssTile, { tile: { ...tile, feeds: [] } });
    expect(screen.getByText(/Aucun flux/)).toBeTruthy();
  });

  it("affiche un message quand le chargement échoue", async () => {
    backend = useFakeBackend({ rss_fetch: () => fail("network", "Hors ligne") }, onePage([tile]));
    await loadSettings();
    render(RssTile, { tile });
    expect((await screen.findByRole("alert")).textContent).toContain("Hors ligne");
  });

  it("actualise les flux à la demande", async () => {
    render(RssTile, { tile });
    await screen.findByText("Récent");
    await fireEvent.click(screen.getByRole("button", { name: "Actualiser les flux" }));
    expect(backend.callsTo("rss_fetch").length).toBeGreaterThanOrEqual(2);
  });
});
