import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../grid/defaultLayout";
import type { FakeBackend } from "../testing/fakeBackend";
import { useFakeBackend } from "../testing/vitest";
import { loadSettings } from "../modules/settings/state.svelte";
import PageActions from "./PageActions.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const clock: TileConfig = { id: "clock-1", kind: "clock", title: "Horloge", size: "4x4" };

let backend: FakeBackend;

function savedPages() {
  return backend.config.layout.pages;
}

async function setup(
  pages: { id: string; name: string; home?: boolean; notch?: boolean; tiles: TileConfig[] }[],
) {
  backend = useFakeBackend({}, { layout: { pages: structuredClone(pages) } });
  await loadSettings();
}

const two = [
  { id: "a", name: "Accueil", home: true, tiles: [clock] },
  { id: "b", name: "Musique", tiles: [] },
];

describe("PageActions", () => {
  beforeEach(async () => {
    await setup(two);
  });

  it("renomme la page courante", async () => {
    render(PageActions, { currentId: "b", onselect: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Renommer la page Musique" }));
    const field = await screen.findByRole("textbox", { name: "Nom de la page" });
    await fireEvent.input(field, { target: { value: "Son" } });
    await fireEvent.submit(field.closest("form") as HTMLFormElement);
    await vi.waitFor(() => expect(savedPages()[1].name).toBe("Son"));
  });

  it("annule le renommage avec Échap", async () => {
    render(PageActions, { currentId: "b", onselect: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Renommer la page Musique" }));
    const field = await screen.findByRole("textbox", { name: "Nom de la page" });
    await fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Nom de la page" })).toBeNull();
    expect(savedPages()[1].name).toBe("Musique");
  });

  it("déplace la page vers la gauche, en horizontal", async () => {
    const onselect = vi.fn();
    render(PageActions, { currentId: "b", vertical: false, onselect });
    await fireEvent.click(
      screen.getByRole("button", { name: "Déplacer la page Musique à gauche" }),
    );
    await vi.waitFor(() => expect(savedPages()[0].id).toBe("b"));
  });

  it("déplace la page vers le bas, en vertical", async () => {
    render(PageActions, { currentId: "a", vertical: true, onselect: () => {} });
    await fireEvent.click(
      screen.getByRole("button", { name: "Déplacer la page Accueil vers le bas" }),
    );
    await vi.waitFor(() => expect(savedPages()[1].id).toBe("a"));
  });

  it("confirme avant de supprimer une page avec ses tuiles", async () => {
    const onselect = vi.fn();
    await setup([
      { id: "a", name: "Accueil", home: true, tiles: [clock] },
      { id: "b", name: "Notes", tiles: [clock, { ...clock, id: "clock-2" }] },
    ]);
    render(PageActions, { currentId: "b", onselect });
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer la page Notes" }));
    expect(screen.getByText(/et ses 2 tuiles/)).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(savedPages().length).toBe(2);

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer la page Notes" }));
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await vi.waitFor(() => expect(savedPages().map((p) => p.id)).not.toContain("b"));
    expect(onselect).toHaveBeenCalledWith("a");
  });

  it("supprime une page vide sans parler de tuiles", async () => {
    render(PageActions, { currentId: "b", onselect: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer la page Musique" }));
    expect(screen.queryByText(/tuile/)).toBeNull();
    expect(screen.getByText(/Supprimer « Musique » \?/)).toBeTruthy();
  });

  it("ne propose pas de supprimer la page d'accueil", async () => {
    render(PageActions, { currentId: "a", onselect: () => {} });
    expect(
      (screen.getByRole("button", { name: "Supprimer la page Accueil" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("ne laisse pas supprimer la dernière page normale", async () => {
    await setup([{ id: "b", name: "Seule", tiles: [] }]);
    render(PageActions, { currentId: "b", onselect: () => {} });
    expect(
      (screen.getByRole("button", { name: "Supprimer la page Seule" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
