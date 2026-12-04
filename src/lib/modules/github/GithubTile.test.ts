import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clampRefreshMinutes, reasonLabel, type GithubActivity } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import GithubTile from "./GithubTile.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { settingsScreen } from "../../navigation/settingsScreen.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const empty = { items: [], total: 0, error: null };

const activity: GithubActivity = {
  reviewRequests: {
    total: 2,
    error: null,
    items: [
      {
        title: "Ajouter le minuteur",
        repo: "o/r",
        number: 12,
        url: "https://github.com/o/r/pull/12",
        updatedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
        kind: "pullRequest",
        reason: null,
      },
    ],
  },
  myPullRequests: empty,
  assignedIssues: {
    ...empty,
    error: "accès refusé : le jeton GitHub n'a pas les droits nécessaires",
  },
  notifications: {
    total: 1,
    error: null,
    items: [
      {
        title: "Corriger le lanceur",
        repo: "o/r",
        number: 7,
        url: "https://github.com/o/r/pull/7",
        updatedAt: new Date().toISOString(),
        kind: "pullRequest",
        reason: "mention",
      },
    ],
  },
};

function tile(size: TileConfig["size"]): TileConfig {
  return { id: "github-1", kind: "github", title: "GitHub", size };
}

beforeEach(() => {
  backend = useFakeBackend({ github_activity: activity });
});

describe("fonctions d'affichage", () => {
  it("traduit la raison d'une notification", () => {
    expect(reasonLabel("review_requested")).toBe("relecture demandée");
    expect(reasonLabel("autre_raison")).toBe("autre raison");
    expect(reasonLabel(null)).toBe("");
  });

  it("garde l'intervalle dans les limites", () => {
    expect(clampRefreshMinutes(undefined)).toBe(5);
    expect(clampRefreshMinutes(500)).toBe(60);
  });
});

describe("GithubTile", () => {
  it("affiche les compteurs et la liste choisie", async () => {
    render(GithubTile, { tile: tile("8x8") });

    expect(await screen.findByText("Ajouter le minuteur")).toBeTruthy();
    expect(screen.getByText(/o\/r#12/).textContent).toContain("3 h");

    await fireEvent.click(screen.getByRole("button", { name: /Notifications non lues/ }));
    expect(screen.getByText(/mentionné/)).toBeTruthy();
  });

  it("ouvre un élément dans le navigateur", async () => {
    render(GithubTile, { tile: tile("4x8") });

    await fireEvent.click(await screen.findByText("Ajouter le minuteur"));

    expect(backend.callsTo("launcher_launch")).toContainEqual({
      target: "https://github.com/o/r/pull/12",
      args: "",
    });
  });

  it("affiche deux notifications identiques sans erreur de clé", async () => {
    // Deux commits du même dépôt au même titre : même adresse de dépôt, même titre.
    const commit = {
      title: "Mettre à jour le README",
      repo: "o/r",
      number: null,
      url: "https://github.com/o/r",
      updatedAt: "2026-11-26T10:00:00Z",
      kind: "commit",
      reason: "subscribed",
    };
    backend = useFakeBackend({
      github_activity: {
        ...activity,
        notifications: { items: [commit, { ...commit }], total: 2, error: null },
      },
    });
    render(GithubTile, { tile: tile("4x8") });

    await fireEvent.click(await screen.findByRole("button", { name: /Notifications non lues/ }));

    expect(screen.getAllByText("Mettre à jour le README")).toHaveLength(2);
  });

  it("montre l'erreur d'une seule liste sans cacher les autres", async () => {
    render(GithubTile, { tile: tile("8x8") });

    await fireEvent.click(await screen.findByRole("button", { name: /Issues assignées/ }));

    expect(screen.getByRole("alert").textContent).toContain("droits nécessaires");
    expect(screen.getByRole("button", { name: /PR à relire/ }).textContent).toContain("2");
  });

  it.each(["4x4", "8x4", "12x4"] as const)(
    "en %s (une seule ligne), un compteur ouvre la page GitHub de la liste",
    async (size) => {
      render(GithubTile, { tile: tile(size) });

      await fireEvent.click(await screen.findByRole("button", { name: /PR à relire/ }));

      expect(backend.callsTo("launcher_launch")).toContainEqual({
        target: "https://github.com/pulls/review-requested",
        args: "",
      });
      expect(screen.queryByText("Ajouter le minuteur")).toBeNull();
      // Les boutons du pied de page restent là, même dans la plus petite tuile.
      expect(screen.getByRole("button", { name: "Actualiser" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Ouvrir sur GitHub" })).toBeTruthy();
    },
  );

  it("invite à se connecter sans compte", async () => {
    backend.set("github_activity", fail("not_connected", "un message reformulé par le Rust"));
    render(GithubTile, { tile: tile("8x8") });

    await fireEvent.click(await screen.findByRole("button", { name: "Se connecter" }));

    expect(settingsScreen).toEqual({ open: true, section: "github" });
  });
});
