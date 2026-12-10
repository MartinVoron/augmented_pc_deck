import { open } from "@tauri-apps/plugin-dialog";
import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings } from "../settings/state.svelte";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import ShortcutsDialog from "./ShortcutsDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({ onDragDropEvent: () => Promise.resolve(() => {}) }),
}));
const mockedOpen = vi.mocked(open);

let backend: FakeBackend;

function savedShortcuts() {
  return backend.config.layout.pages[0].tiles[0].shortcuts ?? [];
}

describe("ShortcutsDialog", () => {
  beforeEach(async () => {
    mockedOpen.mockReset();
    backend = useFakeBackend(
      {},
      onePage([
        {
          id: "launcher-1",
          kind: "launcher",
          title: "Raccourcis",
          size: "8x4",
          shortcuts: [{ id: "raccourci-1", name: "Bloc-notes", target: "C:\\notepad.exe" }],
        },
      ]),
    );
    await loadSettings();
  });

  it("ajoute un raccourci vers une URL, avec un nom proposé", async () => {
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });

    await fireEvent.click(screen.getByRole("button", { name: "Ajouter un raccourci" }));
    await fireEvent.input(screen.getByLabelText(/Cible/), {
      target: { value: "https://www.github.com" },
    });
    expect(screen.getByLabelText<HTMLInputElement>("Nom").value).toBe("github.com");
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(savedShortcuts()).toEqual([
      { id: "raccourci-1", name: "Bloc-notes", target: "C:\\notepad.exe" },
      { id: "raccourci-2", name: "github.com", target: "https://www.github.com" },
    ]);
  });

  it("choisit la cible avec le sélecteur de fichier", async () => {
    mockedOpen.mockResolvedValue("C:\\Jeux\\Jeu.exe");
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });

    await fireEvent.click(screen.getByRole("button", { name: "Ajouter un raccourci" }));
    await fireEvent.click(screen.getByRole("button", { name: "Fichier…" }));

    expect(await screen.findByDisplayValue("C:\\Jeux\\Jeu.exe")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Nom").value).toBe("Jeu");
  });

  it("modifie le nom, les arguments et l'icône d'un raccourci", async () => {
    mockedOpen.mockResolvedValue("C:\\icones\\note.png");
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });

    await fireEvent.click(screen.getByRole("button", { name: "Modifier Bloc-notes" }));
    await fireEvent.input(screen.getByLabelText("Nom"), { target: { value: "Notes" } });
    await fireEvent.input(screen.getByLabelText("Arguments de lancement"), {
      target: { value: "todo.txt" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Icône personnalisée…" }));
    await screen.findByRole("button", { name: "Icône d'origine" });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(savedShortcuts()).toEqual([
      {
        id: "raccourci-1",
        name: "Notes",
        target: "C:\\notepad.exe",
        args: "todo.txt",
        icon: "data:image/png;base64,AQID",
      },
    ]);
  });

  it("supprime un raccourci", async () => {
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Bloc-notes" }));

    expect(savedShortcuts()).toEqual([]);
  });
});

describe("ShortcutsDialog : déplacer, icône et erreurs", () => {
  const twoShortcuts = [
    { id: "r-1", name: "Premier", target: "C:\\a.exe" },
    { id: "r-2", name: "Second", target: "C:\\b.exe" },
  ];

  beforeEach(async () => {
    mockedOpen.mockReset();
    backend = useFakeBackend(
      {},
      onePage([
        {
          id: "launcher-1",
          kind: "launcher",
          title: "Raccourcis",
          size: "8x4",
          shortcuts: twoShortcuts,
        },
      ]),
    );
    await loadSettings();
  });

  it("monte et descend un raccourci", async () => {
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Monter Second" }));
    await vi.waitFor(() => expect(savedShortcuts().map((s) => s.id)).toEqual(["r-2", "r-1"]));
  });

  it("ne bouge pas le premier vers le haut ni le dernier vers le bas", async () => {
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });
    expect(
      (screen.getByRole("button", { name: "Monter Premier" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Descendre Second" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("ouvre un raccourci existant pour le modifier, puis revient à la liste par Annuler", async () => {
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Modifier Premier" }));
    expect(screen.getByRole("button", { name: "Icône personnalisée…" })).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.getByRole("button", { name: "Modifier Premier" })).toBeTruthy();
  });

  it("choisit une icône personnalisée puis revient à l'icône d'origine", async () => {
    mockedOpen.mockResolvedValue("C:\\icone.png");
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Modifier Premier" }));
    await fireEvent.click(screen.getByRole("button", { name: "Icône personnalisée…" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Icône d'origine" })).toBeTruthy(),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Icône d'origine" }));
    expect(screen.queryByRole("button", { name: "Icône d'origine" })).toBeNull();
  });

  it("n'enregistre pas un raccourci dont la cible est vide", async () => {
    render(ShortcutsDialog, { tileId: "launcher-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Ajouter un raccourci" }));
    expect(
      (screen.getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
