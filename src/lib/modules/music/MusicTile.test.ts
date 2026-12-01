import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentPosition, formatTime, type NowPlaying } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import MusicTile from "./MusicTile.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const tile: TileConfig = { id: "music-1", kind: "music", title: "Musique", size: "2x2" };
const track: NowPlaying = {
  title: "Clair de lune",
  artist: "Claude Debussy",
  album: "Suite bergamasque",
  source: "Spotify",
  status: "paused",
  positionMs: 95_000,
  durationMs: 300_000,
  updatedAt: 1_000,
  thumbnail: "data:image/png;base64,AQID",
  canPlayPause: true,
  canNext: true,
  canPrevious: false,
};

describe("MusicTile", () => {
  it("affiche le titre, l'artiste, la pochette et la progression", async () => {
    backend = useFakeBackend({ music_now_playing: track });
    render(MusicTile, { tile });

    expect(await screen.findByText("Clair de lune")).toBeTruthy();
    expect(screen.getByText("Claude Debussy")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Pochette de Suite bergamasque" })).toBeTruthy();
    expect(screen.getByText(/Spotify/).textContent).toContain("en pause");
    const bar = screen.getByRole("progressbar", { name: "Progression du morceau" });
    expect(bar.getAttribute("aria-valuetext")).toBe("1:35 sur 5:00");
  });

  it("affiche un état vide quand rien ne joue", async () => {
    backend = useFakeBackend({ music_now_playing: null });
    render(MusicTile, { tile });

    expect(await screen.findByText("Rien ne joue en ce moment.")).toBeTruthy();
  });

  it("fait avancer la position pendant la lecture seulement", () => {
    const playing = { ...track, status: "playing" as const };
    expect(currentPosition(playing, 11_000)).toBe(105_000);
    expect(currentPosition(playing, 10_000_000)).toBe(300_000);
    expect(currentPosition(track, 11_000)).toBe(95_000);
    expect(formatTime(3_723_000)).toBe("1:02:03");
  });
});

describe("MusicTile, contrôles", () => {
  beforeEach(() => {
    backend = useFakeBackend({ music_now_playing: track });
  });

  it("envoie lecture/pause et suivant à l'application", async () => {
    render(MusicTile, { tile });

    await fireEvent.click(await screen.findByRole("button", { name: "Lecture" }));
    expect(backend.callsTo("music_control")).toContainEqual({ action: "playPause" });

    await fireEvent.click(screen.getByRole("button", { name: "Morceau suivant" }));
    expect(backend.callsTo("music_control")).toContainEqual({ action: "next" });
  });

  it("grise les boutons que la source ne propose pas", async () => {
    render(MusicTile, { tile });

    const previous = await screen.findByRole("button", { name: "Morceau précédent" });
    expect((previous as HTMLButtonElement).disabled).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Morceau suivant" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("affiche un message si l'application refuse", async () => {
    backend.set("music_control", fail("permission_denied", "commande refusée"));
    render(MusicTile, { tile });

    await fireEvent.click(await screen.findByRole("button", { name: "Lecture" }));
    expect((await screen.findByRole("alert")).textContent).toBe("commande refusée");
  });
});
