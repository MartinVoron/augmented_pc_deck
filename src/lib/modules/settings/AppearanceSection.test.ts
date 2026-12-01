import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from ".";
import AppearanceSection from "./AppearanceSection.svelte";
import { blurPreview } from "../../appearance/state.svelte";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

/** Section `appearance` enregistrée par le Rust. */
function savedAppearance(): Config["appearance"] {
  return backend.config.appearance;
}

describe("AppearanceSection", () => {
  beforeEach(async () => {
    backend = useFakeBackend();
    await loadSettings();
  });

  it("propose le thème Classique par défaut, sans mode clair ni flou", () => {
    render(AppearanceSection);

    expect((screen.getByRole("radio", { name: "Classique" }) as HTMLInputElement).checked).toBe(
      true,
    );
    const mode = screen.getByRole("combobox", { name: "Clair ou sombre" }) as HTMLSelectElement;
    expect(mode.disabled).toBe(true);
    const blur = screen.getByRole("slider", { name: "Flou des tuiles" }) as HTMLInputElement;
    expect(blur.disabled).toBe(true);
    expect(blur.value).toBe("100");
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("enregistre le thème Verre, puis le mode", async () => {
    render(AppearanceSection);

    await fireEvent.click(screen.getByRole("radio", { name: "Verre" }));
    expect(savedAppearance()).toEqual({ theme: "glass", mode: "system", blur: 100 });

    const mode = screen.getByRole("combobox", { name: "Clair ou sombre" }) as HTMLSelectElement;
    await vi.waitFor(() => expect(mode.disabled).toBe(false));
    await fireEvent.change(mode, { target: { value: "light" } });
    expect(savedAppearance()?.mode).toBe("light");
  });

  it("affiche le flou en direct et l'enregistre au lâcher du curseur", async () => {
    render(AppearanceSection);
    await fireEvent.click(screen.getByRole("radio", { name: "Verre" }));
    const saves = () => backend.callsTo("settings_update").length;
    const before = saves();

    const blur = screen.getByRole("slider", { name: "Flou des tuiles" }) as HTMLInputElement;
    await vi.waitFor(() => expect(blur.disabled).toBe(false));
    await fireEvent.input(blur, { target: { value: "30" } });
    expect(blurPreview.value).toBe(30);
    expect(screen.getByText("30 %")).toBeTruthy();
    expect(saves()).toBe(before);

    await fireEvent.change(blur, { target: { value: "30" } });
    await vi.waitFor(() => expect(blurPreview.value).toBeNull());
    expect(saves()).toBe(before + 1);
    expect(savedAppearance()).toEqual({ theme: "glass", mode: "system", blur: 30 });
    expect(screen.getByText("30 %")).toBeTruthy();
  });

  it("descend jusqu'à 0 % (tuiles transparentes)", async () => {
    render(AppearanceSection);
    await fireEvent.click(screen.getByRole("radio", { name: "Verre" }));
    const blur = screen.getByRole("slider", { name: "Flou des tuiles" });
    await fireEvent.change(blur, { target: { value: "0" } });
    await vi.waitFor(() => expect(savedAppearance()?.blur).toBe(0));
  });

  it("enregistre le flou même sans lâcher détecté (WebKitGTK)", async () => {
    vi.useFakeTimers();
    try {
      render(AppearanceSection);
      await fireEvent.click(screen.getByRole("radio", { name: "Verre" }));
      const blur = screen.getByRole("slider", { name: "Flou des tuiles" });
      await fireEvent.input(blur, { target: { value: "40" } });
      await fireEvent.input(blur, { target: { value: "20" } });
      await vi.advanceTimersByTimeAsync(500);
      expect(savedAppearance()?.blur).toBe(20);
      expect(blurPreview.value).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("montre un aperçu du flou avec le thème Verre", async () => {
    const { container } = render(AppearanceSection);
    expect(container.querySelector(".blur-sample")).toBeNull();
    await fireEvent.click(screen.getByRole("radio", { name: "Verre" }));
    await vi.waitFor(() => expect(container.querySelector(".blur-sample")).not.toBeNull());
  });
});
