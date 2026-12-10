import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import AppearancePages from "./AppearancePages.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

function firstPage() {
  return backend.config.layout.pages[0];
}

describe("AppearancePages", () => {
  beforeEach(async () => {
    backend = useFakeBackend();
    await loadSettings();
    backend.config.layout.pages[0].color = "#112233";
    backend = useFakeBackend({}, { layout: backend.config.layout });
    await loadSettings();
  });

  it("change la couleur d'icône d'une page", async () => {
    render(AppearancePages);
    const name = firstPage().name;
    await fireEvent.change(screen.getByLabelText(`Couleur de l'icône : ${name}`), {
      target: { value: "#ff0000" },
    });
    await vi.waitFor(() => expect(firstPage().color).toBe("#ff0000"));
  });

  it("revient à la couleur du thème avec « Défaut »", async () => {
    render(AppearancePages);
    const name = firstPage().name;
    await fireEvent.click(screen.getAllByRole("button", { name: "Défaut" })[0]);
    await vi.waitFor(() => expect(firstPage().color).toBeUndefined());
    expect(
      (screen.getByLabelText(`Couleur de l'icône : ${name}`) as HTMLInputElement).disabled,
    ).toBe(false);
  });

  it("remet toutes les pages à la couleur du thème", async () => {
    render(AppearancePages);
    await fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    await vi.waitFor(() => expect(firstPage().color).toBeUndefined());
  });
});
