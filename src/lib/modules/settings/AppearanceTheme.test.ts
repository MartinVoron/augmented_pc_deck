import { fireEvent, render, screen } from "@testing-library/svelte";
import { open } from "@tauri-apps/plugin-dialog";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import type { AppearanceSettings } from "../../appearance";
import AppearanceTheme from "./AppearanceTheme.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

let backend: FakeBackend;

const withMedia = {
  theme: "glass",
  blur: 80,
  custom: {
    background: "fond.png",
    backgroundOpacity: 60,
    notchMedia: "media.png",
    notchMediaOpacity: 40,
    notchPageBackground: "page.png",
    notchPageBackgroundOpacity: 30,
  },
};

async function setup(
  appearance: Record<string, unknown> = { theme: "dark", blur: 100 },
  overrides = {},
) {
  backend = useFakeBackend(overrides, { appearance } as never);
  await loadSettings();
  return render(AppearanceTheme);
}

function custom(): Partial<NonNullable<AppearanceSettings["custom"]>> {
  return backend.config.appearance!.custom ?? {};
}

describe("AppearanceTheme", () => {
  beforeEach(() => {
    vi.mocked(open).mockReset();
  });

  it("change de thème", async () => {
    await setup();
    await fireEvent.click(screen.getByRole("radio", { name: "Clair" }));
    await vi.waitFor(() => expect(backend.config.appearance!.theme).toBe("light"));
  });

  it("règle la couleur, l'écriture et l'opacité d'une zone, puis la remet par défaut", async () => {
    await setup();
    await fireEvent.change(screen.getByLabelText("Couleur : Application"), {
      target: { value: "#101010" },
    });
    await vi.waitFor(() => expect(custom().app?.color).toBe("#101010"));

    await fireEvent.change(screen.getByLabelText("Couleur d'écriture : Encoche"), {
      target: { value: "#fafafa" },
    });
    await vi.waitFor(() => expect(custom().notch?.text).toBe("#fafafa"));

    await fireEvent.change(screen.getByLabelText("Opacité : Application"), {
      target: { value: "40" },
    });
    await vi.waitFor(() => expect(custom().app?.opacity).toBe(40));

    await fireEvent.click(screen.getAllByRole("button", { name: "Défaut" })[0]);
    await vi.waitFor(() => expect(custom().app?.color).toBeUndefined());
    expect(custom().app?.opacity).toBe(100);
  });

  it("enregistre le flou des tuiles après une pause du curseur", async () => {
    await setup({ theme: "glass", blur: 80 });
    const slider = screen.getByRole("slider", { name: "Flou des tuiles" });
    await fireEvent.input(slider, { target: { value: "30" } });
    expect(screen.getByText("30 %")).toBeTruthy();
    await vi.waitFor(() => expect(backend.config.appearance!.blur).toBe(30), { timeout: 2000 });
  });

  it("enregistre le flou tout de suite au lâcher du curseur", async () => {
    await setup({ theme: "glass", blur: 80 });
    await fireEvent.change(screen.getByRole("slider", { name: "Flou des tuiles" }), {
      target: { value: "55" },
    });
    await vi.waitFor(() => expect(backend.config.appearance!.blur).toBe(55));
  });

  it("indique que le flou ne concerne que le thème Verre macOS", async () => {
    await setup({ theme: "dark", blur: 100 });
    expect(screen.getByText(/ne concerne que le thème Verre macOS/)).toBeTruthy();
  });

  it("règle la transparence du fond, puis revient à 100 %", async () => {
    await setup(withMedia);
    const opacity = screen.getByLabelText("Transparence du fond");
    await fireEvent.change(opacity, { target: { value: "70" } });
    await vi.waitFor(() => expect(custom().backgroundOpacity).toBe(70));
    await fireEvent.change(opacity, { target: { value: "100" } });
    await vi.waitFor(() => expect(custom().backgroundOpacity).toBeUndefined());
  });

  it("choisit une image de fond et la applique", async () => {
    vi.mocked(open).mockResolvedValue("C:\\Images\\nouveau.png");
    await setup({ theme: "dark", blur: 100 });
    await fireEvent.click(screen.getByRole("button", { name: /Choisir une image ou une vidéo/ }));

    await vi.waitFor(() => expect(custom().background).toBe("fond-1.png"));
    expect(backend.callsTo("appearance_background_import")).toEqual([
      { path: "C:\\Images\\nouveau.png" },
    ]);
  });

  it("ne change rien quand le choix de fond est annulé", async () => {
    vi.mocked(open).mockResolvedValue(null);
    await setup({ theme: "dark", blur: 100 });
    await fireEvent.click(screen.getByRole("button", { name: /Choisir une image ou une vidéo/ }));
    await vi.waitFor(() => expect(open).toHaveBeenCalled());
    expect(backend.callsTo("appearance_background_import")).toEqual([]);
  });

  it("retire le fond et son fichier copié", async () => {
    await setup(withMedia);
    await fireEvent.click(screen.getAllByRole("button", { name: "Retirer" })[0]);
    await vi.waitFor(() => expect(custom().background).toBeUndefined());
    expect(custom().backgroundOpacity).toBeUndefined();
    await vi.waitFor(() =>
      expect(backend.callsTo("appearance_background_remove")).toContainEqual({ name: "fond.png" }),
    );
  });

  it("remplace le média de l'encoche et retire celui de la page", async () => {
    vi.mocked(open).mockResolvedValue("C:\\Images\\encoche.gif");
    await setup(withMedia);
    await fireEvent.click(screen.getByRole("button", { name: "Image ou vidéo de l'encoche…" }));
    await vi.waitFor(() => expect(custom().notchMedia).toBe("fond-1.png"));
    await vi.waitFor(() =>
      expect(backend.callsTo("appearance_background_remove")).toContainEqual({ name: "media.png" }),
    );

    await fireEvent.click(screen.getAllByRole("button", { name: "Retirer" })[1]);
    await vi.waitFor(() => expect(custom().notchPageBackground).toBeUndefined());
    expect(custom().notchPageBackgroundOpacity).toBeUndefined();
  });

  it("règle la transparence du média de l'encoche", async () => {
    await setup(withMedia);
    await fireEvent.change(screen.getByLabelText("Transparence du média de l'encoche"), {
      target: { value: "90" },
    });
    await vi.waitFor(() => expect(custom().notchMediaOpacity).toBe(90));
  });

  it("garde le réglage quand la suppression du fichier échoue", async () => {
    backend = useFakeBackend(
      { appearance_background_remove: () => fail("internal", "verrouillé") },
      { appearance: withMedia } as never,
    );
    await loadSettings();
    render(AppearanceTheme);
    await fireEvent.click(screen.getAllByRole("button", { name: "Retirer" })[0]);
    await vi.waitFor(() => expect(custom().background).toBeUndefined());
  });

  it("remet toutes les personnalisations à zéro", async () => {
    await setup(withMedia);
    await fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    await vi.waitFor(() => expect(backend.config.appearance!.custom).toBeUndefined());
    await vi.waitFor(() =>
      expect(backend.callsTo("appearance_background_remove").map((c) => c?.name)).toEqual(
        expect.arrayContaining(["fond.png", "page.png", "media.png"]),
      ),
    );
  });
});

describe("AppearanceTheme : valeurs par défaut", () => {
  it("affiche 100 % quand aucune transparence n'est réglée, et le flou du thème Verre", async () => {
    await setup({ theme: "glass", blur: 40 });
    expect(screen.getAllByText("100 %").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("40 %")).toBeTruthy();
    expect(screen.getByText(/100 % : tuiles en verre dépoli/)).toBeTruthy();
  });

  it("propose le bouton de réinitialisation même sans personnalisation", async () => {
    await setup({ theme: "dark", blur: 100 });
    expect(screen.getByRole("button", { name: "Réinitialiser" })).toBeTruthy();
  });

  it("garde la transparence du média de l'encoche à 100 % quand elle est revenue par défaut", async () => {
    await setup({
      theme: "dark",
      blur: 100,
      custom: { notchMedia: "m.png", notchMediaOpacity: 100 },
    });
    await fireEvent.change(screen.getByLabelText("Transparence du média de l'encoche"), {
      target: { value: "100" },
    });
    await vi.waitFor(() => expect(custom().notchMediaOpacity).toBeUndefined());
  });
});
