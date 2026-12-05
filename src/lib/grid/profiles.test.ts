import { describe, expect, it } from "vitest";
import type { LayoutSettings } from "../modules/settings";
import {
  activeProfile,
  cleanProfileName,
  createProfile,
  listProfiles,
  otherProfileTiles,
  removeProfile,
  renameProfile,
  switchProfile,
} from "./profiles";

const page = (id: string, kind = "clock") => ({
  id,
  name: id,
  tiles: [{ id: `${kind}-1`, kind, title: kind, size: "8x4" as const }],
});

const single = (): LayoutSettings => ({ pages: [page("accueil")] });

describe("profils de disposition", () => {
  it("garde le profil Principal quand il n'y en a pas d'autre", () => {
    expect(activeProfile(single())).toEqual({ id: "principal", name: "Principal" });
    expect(listProfiles(single())).toEqual([{ id: "principal", name: "Principal", active: true }]);
  });

  it("crée un profil copié du profil actif, puis l'active", () => {
    const layout = createProfile(single(), "Jeu");

    expect(activeProfile(layout).name).toBe("Jeu");
    expect(layout.pages.map((p) => p.id)).toEqual(["accueil"]);
    expect(listProfiles(layout).map((p) => [p.name, p.active])).toEqual([
      ["Jeu", true],
      ["Principal", false],
    ]);
  });

  it("refait les identifiants de tuiles pour qu'ils restent uniques", () => {
    const layout = createProfile(single(), "Jeu");
    const principal = switchProfile(layout, "principal");
    const ids = [...layout.pages, ...principal.pages].flatMap((p) => p.tiles.map((t) => t.id));

    expect(principal.pages[0].tiles[0].id).toBe("clock-1");
    expect(layout.pages[0].tiles[0].id).toBe("clock-2");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("change de profil en rangeant l'ancien, et revient sans rien perdre", () => {
    const game = createProfile(single(), "Jeu");
    const gameWithPage = { ...game, pages: [...game.pages, page("jeux", "music")] };

    const principal = switchProfile(gameWithPage, "principal");
    expect(principal.pages.map((p) => p.id)).toEqual(["accueil"]);
    expect(activeProfile(principal).name).toBe("Principal");

    const back = switchProfile(principal, "profil-2");
    expect(back.pages.map((p) => p.id)).toEqual(["accueil", "jeux"]);
  });

  it("ne change pas de profil pour un identifiant inconnu ou le profil actif", () => {
    const layout = single();
    expect(switchProfile(layout, "inconnu")).toBe(layout);
    expect(switchProfile(layout, "principal")).toBe(layout);
  });

  it("renomme le profil actif et un autre, et borne le nom", () => {
    const layout = createProfile(single(), "Jeu");
    const renamed = renameProfile(renameProfile(layout, "profil-2", "Travail"), "principal", "");

    expect(listProfiles(renamed).map((p) => p.name)).toEqual(["Travail", "Profil"]);
    expect(cleanProfileName("   ")).toBe("Profil");
    expect(cleanProfileName("x".repeat(50))).toHaveLength(30);
  });

  it("supprime un profil non actif sans toucher au profil actif", () => {
    const layout = createProfile(single(), "Jeu");
    const next = removeProfile(layout, "principal");

    expect(listProfiles(next).map((p) => p.name)).toEqual(["Jeu"]);
  });

  it("supprime le profil actif en activant un autre", () => {
    const layout = createProfile(single(), "Jeu");
    const next = removeProfile(layout, "profil-2");

    expect(listProfiles(next)).toEqual([{ id: "principal", name: "Principal", active: true }]);
    expect(next.pages.map((p) => p.id)).toEqual(["accueil"]);
  });

  it("supprime le profil actif parmi trois : le premier autre devient actif", () => {
    const two = createProfile(single(), "Jeu");
    const three = createProfile(two, "Travail");
    const next = removeProfile(three, "profil-3");

    expect(listProfiles(next).map((p) => p.name)).toEqual(["Principal", "Jeu"]);
  });

  it("réserve les identifiants de tuiles des autres profils", () => {
    const layout = createProfile(single(), "Jeu");
    const reserved = otherProfileTiles(layout).map((t) => t.id);

    expect(reserved).toEqual(["clock-1"]);
    expect(layout.pages[0].tiles[0].id).toBe("clock-2");
  });

  it("garde toujours au moins un profil", () => {
    const layout = single();
    expect(removeProfile(layout, "principal")).toBe(layout);
  });
});
