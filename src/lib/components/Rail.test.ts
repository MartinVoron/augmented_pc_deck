import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../App.svelte";
import type { PageSettings } from "../modules/settings";
import type { FakeBackend } from "../testing/fakeBackend";
import { useFakeBackend } from "../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const startPages: PageSettings[] = [
  {
    id: "page-1",
    name: "Principal",
    tiles: [{ id: "timers-1", kind: "timers", title: "Minuteurs", size: "4x4" }],
  },
  {
    id: "page-2",
    name: "Musique",
    tiles: [{ id: "clock-1", kind: "clock", title: "Horloge", size: "8x4" }],
  },
];

function savedPages(): PageSettings[] {
  return backend.config.layout.pages;
}

function tileTitles(): string[] {
  return screen.getAllByRole("region").map((tile) => tile.getAttribute("aria-label") ?? "");
}

describe("rail des pages de tuiles", () => {
  beforeEach(() => {
    usePages(startPages);
  });

  function usePages(pages: PageSettings[]) {
    backend = useFakeBackend({}, { layout: { pages: structuredClone(pages) } });
  }

  async function openApp() {
    render(App);
    await screen.findByRole("region", { name: "Minuteurs" });
  }

  it("passe d'une page à l'autre avec le rail", async () => {
    await openApp();
    expect(tileTitles()).toEqual(["Minuteurs"]);

    await fireEvent.click(screen.getByRole("tab", { name: "Musique" }));
    expect(tileTitles()).toEqual(["Horloge"]);
    expect(screen.getByRole("tab", { name: "Musique" }).getAttribute("aria-selected")).toBe("true");

    await fireEvent.keyDown(screen.getByRole("tablist", { name: "Pages de tuiles" }), {
      key: "ArrowUp",
    });
    expect(tileTitles()).toEqual(["Minuteurs"]);
    await fireEvent.keyDown(screen.getByRole("tablist", { name: "Pages de tuiles" }), {
      key: "ArrowDown",
    });
    expect(tileTitles()).toEqual(["Horloge"]);
  });

  it("place le rail vertical à gauche dans la fenêtre normale", async () => {
    await openApp();
    const rail = screen.getByRole("navigation", { name: "Pages" });
    expect(rail.dataset.edge).toBe("left");
    expect(
      screen.getByRole("tablist", { name: "Pages de tuiles" }).getAttribute("aria-orientation"),
    ).toBe("vertical");
    // Les boutons de la disposition et des paramètres sont au bout du rail.
    expect(rail.contains(screen.getByRole("button", { name: "Modifier la disposition" }))).toBe(
      true,
    );
    expect(rail.contains(screen.getByRole("button", { name: "Ouvrir les paramètres" }))).toBe(true);
  });

  it("quitte les paramètres quand on choisit une page", async () => {
    await openApp();
    await fireEvent.click(screen.getByRole("button", { name: "Ouvrir les paramètres" }));
    expect(screen.getByRole("heading", { name: "Paramètres", level: 1 })).toBeTruthy();

    await fireEvent.click(screen.getByRole("tab", { name: "Musique" }));
    expect(screen.queryByRole("heading", { name: "Paramètres", level: 1 })).toBeNull();
    expect(tileTitles()).toEqual(["Horloge"]);
  });

  it("crée une page à partir d'un modèle et l'affiche", async () => {
    await openApp();
    await fireEvent.click(screen.getByRole("button", { name: /Modifier la disposition/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Nouvelle page" }));

    await fireEvent.click(screen.getByRole("radio", { name: /Détente/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Créer la page" }));

    await vi.waitFor(() => expect(savedPages()).toHaveLength(4));
    // La page de l'encoche reste la dernière.
    expect(savedPages().at(-1)?.id).toBe("notch");
    const page = savedPages()[2];
    expect(page.name).toBe("Détente");
    // L'horloge existe déjà sur une autre page : la nouvelle a un autre identifiant.
    expect(page.tiles.map((t) => t.id)).toEqual(["music-1", "clock-2", "weather-1"]);
    // La page s'affiche une fois l'enregistrement terminé.
    await vi.waitFor(() =>
      expect(screen.getByRole("tab", { name: /Détente/ }).getAttribute("aria-selected")).toBe(
        "true",
      ),
    );
  });

  it("renomme, déplace et supprime une page", async () => {
    await openApp();
    await fireEvent.click(screen.getByRole("button", { name: /Modifier la disposition/ }));
    await fireEvent.click(screen.getByRole("tab", { name: /Musique/ }));

    await fireEvent.click(screen.getByRole("button", { name: "Renommer la page Musique" }));
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom de la page" }), {
      target: { value: "Soirée" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Valider le nom" }));
    await vi.waitFor(() => expect(savedPages()[1].name).toBe("Soirée"));

    await fireEvent.click(
      screen.getByRole("button", { name: "Déplacer la page Soirée vers le haut" }),
    );
    await vi.waitFor(() =>
      expect(savedPages().map((p) => p.id)).toEqual(["page-2", "page-1", "notch"]),
    );

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer la page Soirée" }));
    expect(screen.getByText(/Supprimer « Soirée » et sa tuile/)).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await vi.waitFor(() => expect(savedPages().map((p) => p.id)).toEqual(["page-1", "notch"]));
    expect(screen.getByRole("button", { name: "Supprimer la page Principal" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("s'ouvre sur l'écran d'accueil, qui ne peut pas être supprimé", async () => {
    usePages([
      startPages[0],
      {
        id: "accueil",
        name: "Accueil",
        home: true,
        tiles: [{ id: "clock-2", kind: "clock", title: "Mon horloge", size: "8x4" }],
      },
    ]);
    await openApp();
    await vi.waitFor(() => expect(tileTitles()).toEqual(["Mon horloge"]));
    expect(screen.getByRole("tab", { name: "Accueil" }).getAttribute("aria-selected")).toBe("true");

    await fireEvent.click(screen.getByRole("tab", { name: "Principal" }));
    expect(tileTitles()).toEqual(["Minuteurs"]);
    await fireEvent.click(screen.getByRole("tab", { name: "Accueil" }));
    expect(tileTitles()).toEqual(["Mon horloge"]);

    await fireEvent.click(screen.getByRole("button", { name: /Modifier la disposition/ }));
    const remove = screen.getByRole("button", { name: "Supprimer la page Accueil" });
    expect(remove).toHaveProperty("disabled", true);
    expect(remove.getAttribute("title")).toBe("L'écran d'accueil ne peut pas être supprimé");
  });

  it("montre la page de l'encoche dans le rail, sans pouvoir la supprimer", async () => {
    usePages([startPages[0]]);
    await openApp();
    // Avec une seule page, la liste reste là pour garnir la page de l'encoche.
    const tab = await screen.findByRole("tab", { name: "Page notch" });
    await fireEvent.click(tab);
    expect(tileTitles()).toEqual(["Horloge", "Musique"]);

    await fireEvent.click(screen.getByRole("button", { name: /Modifier la disposition/ }));
    const remove = screen.getByRole("button", { name: "Supprimer la page Page notch" });
    expect(remove).toHaveProperty("disabled", true);
    expect(remove.getAttribute("title")).toBe("La page de l'encoche ne peut pas être supprimée");
  });
});
