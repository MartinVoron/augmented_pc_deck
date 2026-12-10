import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../grid/defaultLayout";
import { onePage, useFakeBackend } from "../testing/vitest";
import { loadSettings } from "./settings/state.svelte";
import ApiEditOptions from "./api/ApiEditOptions.svelte";
import BourseEditOptions from "./bourse/BourseEditOptions.svelte";
import RssEditOptions from "./rss/RssEditOptions.svelte";
import ScriptsEditOptions from "./scripts/ScriptsEditOptions.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const cases = [
  { name: "API", Component: ApiEditOptions, kind: "api", tile: { apiUrl: "https://a.fr" } },
  { name: "Bourse", Component: BourseEditOptions, kind: "bourse", tile: {} },
  { name: "RSS", Component: RssEditOptions, kind: "rss", tile: { feeds: [] } },
  { name: "Scripts", Component: ScriptsEditOptions, kind: "scripts", tile: { scripts: [] } },
] as const;

describe.each(cases)("options d'édition $name", ({ Component, kind, tile: extra }) => {
  const tile = { id: `${kind}-1`, kind, title: "Tuile", size: "8x8", ...extra } as TileConfig;

  beforeEach(async () => {
    useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("ouvre la fenêtre de réglages de la tuile au clic", async () => {
    render(Component, { tile });
    await fireEvent.click(screen.getByRole("button", { name: /…$/ }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
