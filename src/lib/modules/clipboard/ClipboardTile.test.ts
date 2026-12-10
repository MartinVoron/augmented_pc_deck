import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import type { ClipEntry } from ".";
import ClipboardTile from "./ClipboardTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const now = Date.now();
const history: ClipEntry[] = [
  { text: "Première ligne\nsuite", copiedAt: now - 60_000 },
  { text: "x".repeat(120), copiedAt: now - 1_000 },
];

let backend: FakeBackend;

describe("ClipboardTile", () => {
  beforeEach(() => {
    backend = useFakeBackend({ clipboard_history: history });
  });

  it("n'affiche que la première ligne de chaque copie, la plus récente en premier", async () => {
    render(ClipboardTile, {});
    expect(await screen.findByText("Première ligne")).toBeTruthy();
    const entries = screen.getAllByRole("button", { name: /Recopier/ });
    expect(entries[0].getAttribute("aria-label")).toContain("Recopier : Première ligne");
    expect(entries[1].querySelector(".text")?.textContent?.endsWith("…")).toBe(true);
  });

  it("recopie le texte choisi et indique qu'il est copié", async () => {
    render(ClipboardTile, {});
    await fireEvent.click(await screen.findByRole("button", { name: "Recopier : Première ligne" }));
    expect(backend.callsTo("clipboard_copy")).toEqual([{ text: "Première ligne\nsuite" }]);
    expect(await screen.findByText("copié")).toBeTruthy();
  });

  it("affiche un message quand la copie échoue", async () => {
    backend = useFakeBackend({
      clipboard_history: history,
      clipboard_copy: () => fail("internal", "Presse-papiers occupé"),
    });
    render(ClipboardTile, {});
    await fireEvent.click(await screen.findByRole("button", { name: "Recopier : Première ligne" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Presse-papiers occupé");
  });

  it("indique quand rien n'a encore été copié", async () => {
    backend = useFakeBackend({ clipboard_history: [] });
    render(ClipboardTile, {});
    expect(await screen.findByText("Rien n'a encore été copié.")).toBeTruthy();
  });
});
