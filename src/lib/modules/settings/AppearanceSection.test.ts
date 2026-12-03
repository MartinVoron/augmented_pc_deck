import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from ".";
import AppearanceSection from "./AppearanceSection.svelte";
import { blurPreview } from "../../appearance/state.svelte";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { open } from "@tauri-apps/plugin-dialog";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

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

  it("propose les quatre thèmes, Sombre par défaut, sans flou", () => {
    render(AppearanceSection);

    const names = screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent);
    expect(names.map((name) => name?.trim())).toEqual([
      "Verre macOS",
      "Sombre",
      "Clair",
      "Comme Windows",
    ]);
    expect((screen.getByRole("radio", { name: "Sombre" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByRole("combobox")).toBeNull();
    const blur = screen.getByRole("slider", { name: "Flou des tuiles" }) as HTMLInputElement;
    expect(blur.disabled).toBe(true);
    expect(blur.value).toBe("100");
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("enregistre le thème choisi", async () => {
    render(AppearanceSection);

    await fireEvent.click(screen.getByRole("radio", { name: "Verre macOS" }));
    expect(savedAppearance()).toEqual({ theme: "glass", blur: 100 });

    await fireEvent.click(screen.getByRole("radio", { name: "Comme Windows" }));
    expect(savedAppearance()).toEqual({ theme: "system", blur: 100 });
  });

  it("efface le mode d'une ancienne configuration en enregistrant", async () => {
    backend = useFakeBackend(
      {},
      { appearance: { theme: "glass", mode: "light", blur: 60 } as never },
    );
    await loadSettings();
    render(AppearanceSection);

    expect((screen.getByRole("radio", { name: "Clair" }) as HTMLInputElement).checked).toBe(true);
    await fireEvent.click(screen.getByRole("radio", { name: "Verre macOS" }));
    expect(savedAppearance()).toEqual({ theme: "glass", blur: 60 });
  });

  it("affiche le flou en direct et l'enregistre au lâcher du curseur", async () => {
    render(AppearanceSection);
    await fireEvent.click(screen.getByRole("radio", { name: "Verre macOS" }));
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
    expect(savedAppearance()).toEqual({ theme: "glass", blur: 30 });
    expect(screen.getByText("30 %")).toBeTruthy();
  });

  it("descend jusqu'à 0 % (tuiles transparentes)", async () => {
    render(AppearanceSection);
    await fireEvent.click(screen.getByRole("radio", { name: "Verre macOS" }));
    const blur = screen.getByRole("slider", { name: "Flou des tuiles" });
    await fireEvent.change(blur, { target: { value: "0" } });
    await vi.waitFor(() => expect(savedAppearance()?.blur).toBe(0));
  });

  it("enregistre le flou même sans lâcher détecté (WebKitGTK)", async () => {
    vi.useFakeTimers();
    try {
      render(AppearanceSection);
      await fireEvent.click(screen.getByRole("radio", { name: "Verre macOS" }));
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

  it("montre un aperçu du flou avec le thème Verre macOS", async () => {
    const { container } = render(AppearanceSection);
    expect(container.querySelector(".blur-sample")).toBeNull();
    await fireEvent.click(screen.getByRole("radio", { name: "Verre macOS" }));
    await vi.waitFor(() => expect(container.querySelector(".blur-sample")).not.toBeNull());
  });

  it("propose les sous-pages Thème, Tuiles et Boutons", async () => {
    render(AppearanceSection);
    expect(screen.getByRole("button", { name: "Tuiles" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Boutons" })).toBeTruthy();

    await fireEvent.click(screen.getByRole("button", { name: "Tuiles" }));
    expect(screen.queryByRole("radiogroup", { name: "Thème" })).toBeNull();
    expect(screen.getByRole("slider", { name: "Opacité des tuiles" })).toBeTruthy();
  });

  it("enregistre une couleur et une opacité de zone, puis les réinitialise", async () => {
    render(AppearanceSection);

    await fireEvent.change(screen.getByLabelText("Couleur : Encoche"), {
      target: { value: "#203040" },
    });
    expect(savedAppearance()?.custom?.notch).toEqual({ color: "#203040", opacity: 100 });

    await fireEvent.change(screen.getByLabelText("Opacité : Application"), {
      target: { value: "60" },
    });
    expect(savedAppearance()?.custom?.app).toEqual({ opacity: 60 });

    await fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    expect(savedAppearance()).toEqual({ theme: "dark", blur: 100 });
  });

  it("importe une image de fond choisie, puis la retire", async () => {
    vi.mocked(open).mockResolvedValue("C:/Images/fond.png");
    render(AppearanceSection);

    await fireEvent.click(screen.getByRole("button", { name: "Choisir une image ou une vidéo…" }));
    await vi.waitFor(() => expect(savedAppearance()?.custom?.background).toBe("fond-1.png"));
    expect(backend.callsTo("appearance_background_import")).toEqual([
      { path: "C:/Images/fond.png" },
    ]);

    const remove = await vi.waitFor(() => screen.getByRole("button", { name: "Retirer" }));
    await fireEvent.click(remove);
    await vi.waitFor(() => expect(savedAppearance()?.custom).toBeUndefined());
    await vi.waitFor(() =>
      expect(backend.callsTo("appearance_background_remove")).toEqual([{ name: "fond-1.png" }]),
    );
  });
});
