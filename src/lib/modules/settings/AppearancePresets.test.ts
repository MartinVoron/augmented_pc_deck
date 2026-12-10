import { fireEvent, render, screen } from "@testing-library/svelte";
import { open, save } from "@tauri-apps/plugin-dialog";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { presetFile } from "../../appearance/presets";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import AppearancePresets from "./AppearancePresets.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));

const nuit = {
  id: "preset-1",
  name: "Nuit",
  appearance: { theme: "glass" as const, blur: 60 },
};

let backend: FakeBackend;

async function setup(overrides = {}, presets: unknown[] = []) {
  backend = useFakeBackend(overrides, { appearancePresets: presets } as never);
  await loadSettings();
  render(AppearancePresets);
}

function savedPresets() {
  return backend.config.appearancePresets as { name: string; appearance: unknown }[];
}

describe("AppearancePresets", () => {
  beforeEach(() => {
    vi.mocked(open).mockReset();
    vi.mocked(save).mockReset();
  });

  it("indique qu'aucun préréglage n'existe encore", async () => {
    await setup();
    expect(screen.getByText("Aucun préréglage enregistré.")).toBeTruthy();
  });

  it("enregistre les réglages actuels sous le nom saisi", async () => {
    await setup();
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom du préréglage" }), {
      target: { value: "  Jour " },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer les réglages actuels" }));

    await vi.waitFor(() => expect(savedPresets().map((p) => p.name)).toEqual(["Jour"]));
    await vi.waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("« Jour » enregistré"),
    );
  });

  it("refuse un nom déjà utilisé", async () => {
    await setup({}, [nuit]);
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom du préréglage" }), {
      target: { value: "Nuit" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer les réglages actuels" }));

    expect((await screen.findByRole("status")).textContent).toContain("porte déjà ce nom");
    expect(savedPresets().length).toBe(1);
  });

  it("applique un préréglage à l'application", async () => {
    await setup({}, [nuit]);
    await fireEvent.click(screen.getByRole("button", { name: "Appliquer Nuit" }));

    await vi.waitFor(() => expect(backend.config.appearance).toMatchObject({ theme: "glass" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("« Nuit » appliqué"),
    );
  });

  it("renomme un préréglage", async () => {
    await setup({}, [nuit]);
    await fireEvent.click(screen.getByRole("button", { name: "Renommer Nuit" }));
    await fireEvent.input(screen.getByRole("textbox", { name: "Nouveau nom de Nuit" }), {
      target: { value: "Soir" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Valider" }));

    await vi.waitFor(() => expect(savedPresets()[0].name).toBe("Soir"));
  });

  it("supprime un préréglage", async () => {
    await setup({}, [nuit]);
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Nuit" }));
    await vi.waitFor(() => expect(savedPresets()).toEqual([]));
    expect(backend.callsTo("appearance_background_remove")).toEqual([]);
  });

  it("exporte un préréglage dans le fichier choisi", async () => {
    vi.mocked(save).mockResolvedValue("C:\\Temp\\nuit.json");
    await setup({}, [nuit]);
    await fireEvent.click(screen.getByRole("button", { name: "Exporter Nuit" }));

    await vi.waitFor(() =>
      expect(backend.callsTo("appearance_preset_write")).toEqual([
        {
          path: "C:\\Temp\\nuit.json",
          content: presetFile("Nuit", nuit.appearance, {}),
        },
      ]),
    );
  });

  it("n'écrit rien quand l'export est annulé", async () => {
    vi.mocked(save).mockResolvedValue(null);
    await setup({}, [nuit]);
    await fireEvent.click(screen.getByRole("button", { name: "Exporter Nuit" }));
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    expect(backend.callsTo("appearance_preset_write")).toEqual([]);
  });

  it("importe un préréglage sous un nom libre", async () => {
    vi.mocked(open).mockResolvedValue("C:\\Temp\\nuit.json");
    await setup({ appearance_preset_read: presetFile("Nuit", { theme: "light", blur: 50 }, {}) }, [
      nuit,
    ]);
    await fireEvent.click(screen.getByRole("button", { name: "Importer…" }));

    await vi.waitFor(() => expect(savedPresets().map((p) => p.name)).toEqual(["Nuit", "Nuit (2)"]));
  });

  it("affiche l'échec d'une opération", async () => {
    await setup({ appearance_preset_write: () => fail("internal", "Disque plein") }, [nuit]);
    vi.mocked(save).mockResolvedValue("C:\\Temp\\nuit.json");
    await fireEvent.click(screen.getByRole("button", { name: "Exporter Nuit" }));

    const status = await screen.findByRole("status");
    expect(status.textContent).toContain("Disque plein");
    expect(status.classList.contains("failed")).toBe(true);
  });
});

describe("AppearancePresets : renommage, fonds et cas limites", () => {
  const other = {
    id: "preset-2",
    name: "Jour",
    appearance: { theme: "light" as const, blur: 100 },
  };

  beforeEach(() => {
    vi.mocked(open).mockReset();
  });

  it("refuse un renommage vide ou déjà pris", async () => {
    await setup({}, [nuit, other]);
    await fireEvent.click(screen.getByRole("button", { name: "Renommer Nuit" }));
    const field = await screen.findByRole("textbox", { name: "Nouveau nom de Nuit" });
    await fireEvent.input(field, { target: { value: "  " } });
    await fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Donnez un nom"),
    );

    await fireEvent.input(field, { target: { value: "Jour" } });
    await fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("porte déjà ce nom"),
    );
    expect(savedPresets()[0].name).toBe("Nuit");
  });

  it("annule le renommage avec le bouton Annuler", async () => {
    await setup({}, [nuit]);
    await fireEvent.click(screen.getByRole("button", { name: "Renommer Nuit" }));
    await fireEvent.click(await screen.findByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("textbox", { name: "Nouveau nom de Nuit" })).toBeNull();
  });

  it("copie le fond des réglages dans le préréglage enregistré", async () => {
    backend = useFakeBackend(
      {
        appearance_background_read: "data:image/png;base64,AA==",
        appearance_background_store: "copie.png",
      },
      {
        appearancePresets: [],
        appearance: { theme: "dark", blur: 100, custom: { background: "fond.png" } },
      } as never,
    );
    await loadSettings();
    render(AppearancePresets);
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom du préréglage" }), {
      target: { value: "Avec fond" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer les réglages actuels" }));
    await vi.waitFor(() => expect(savedPresets().length).toBe(1));
    expect(backend.callsTo("appearance_background_read")).toContainEqual({ name: "fond.png" });
    expect(JSON.stringify(savedPresets()[0])).toContain("copie.png");
  });

  it("supprime la copie du fond d'un préréglage supprimé", async () => {
    const withFond = {
      id: "preset-f",
      name: "Fond",
      appearance: { theme: "dark", blur: 100, custom: { background: "copie-f.png" } },
    };
    await setup({}, [withFond]);
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Fond" }));
    await vi.waitFor(() =>
      expect(backend.callsTo("appearance_background_remove")).toContainEqual({
        name: "copie-f.png",
      }),
    );
  });

  it("importe le fond d'un fichier de préréglage", async () => {
    vi.mocked(open).mockResolvedValue("C:\\Temp\\fond.json");
    await setup(
      {
        appearance_preset_read: presetFile(
          "Importé",
          { theme: "dark", blur: 90 },
          { background: "data:image/png;base64,AA==" },
        ),
      },
      [],
    );
    await fireEvent.click(screen.getByRole("button", { name: "Importer…" }));
    await vi.waitFor(() => expect(savedPresets().map((p) => p.name)).toEqual(["Importé"]));
    expect(backend.callsTo("appearance_background_store")).toContainEqual({
      dataUrl: "data:image/png;base64,AA==",
    });
  });

  it("n'importe rien quand le choix de fichier est annulé", async () => {
    vi.mocked(open).mockResolvedValue(null);
    await setup({}, []);
    await fireEvent.click(screen.getByRole("button", { name: "Importer…" }));
    await vi.waitFor(() => expect(open).toHaveBeenCalled());
    expect(backend.callsTo("appearance_preset_read")).toEqual([]);
  });
});
