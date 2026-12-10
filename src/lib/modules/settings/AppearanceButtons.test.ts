import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import AppearanceButtons from "./AppearanceButtons.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

function savedButtons() {
  return backend.config.appearance!.custom?.buttons;
}

describe("AppearanceButtons", () => {
  beforeEach(async () => {
    backend = useFakeBackend();
    await loadSettings();
  });

  it("change le style d'une zone", async () => {
    render(AppearanceButtons);
    const group = screen.getAllByRole("group")[0];
    await fireEvent.click(
      Array.from(group.querySelectorAll("button")).find(
        (b) => b.textContent?.trim() === "En relief",
      )!,
    );
    await vi.waitFor(() => expect(savedButtons()?.app?.style).toBe("relief"));
  });

  it("change la couleur de fond et la couleur d'écriture", async () => {
    render(AppearanceButtons);
    await fireEvent.change(screen.getByLabelText("Couleur des boutons : Application"), {
      target: { value: "#00ff00" },
    });
    await vi.waitFor(() => expect(savedButtons()?.app?.color).toBe("#00ff00"));

    await fireEvent.change(screen.getByLabelText("Couleur d'écriture des boutons : Application"), {
      target: { value: "#000000" },
    });
    await vi.waitFor(() => expect(savedButtons()?.app?.text).toBe("#000000"));
  });

  it("revient aux couleurs du thème pour une zone", async () => {
    backend = useFakeBackend(
      {},
      {
        appearance: {
          theme: "dark",
          blur: 100,
          custom: { buttons: { app: { color: "#123456" } } },
        } as never,
      },
    );
    await loadSettings();
    render(AppearanceButtons);
    const defaults = screen.getAllByRole("button", { name: "Défaut" });
    await fireEvent.click(defaults[0]);
    await vi.waitFor(() => expect(savedButtons()?.app?.color).toBeUndefined());
  });

  it("réinitialise tous les boutons", async () => {
    render(AppearanceButtons);
    await fireEvent.change(screen.getByLabelText("Couleur des boutons : Application"), {
      target: { value: "#00ff00" },
    });
    await vi.waitFor(() => expect(savedButtons()).toBeDefined());
    await fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    await vi.waitFor(() => expect(backend.config.appearance!.custom?.buttons).toBeUndefined());
  });
});
