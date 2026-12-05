import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isUpcoming, startTime, type Agenda, type CalendarEvent } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import CalendarTile from "./CalendarTile.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { settingsScreen } from "../../navigation/settingsScreen.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

const now = Date.now();
const minutes = (m: number) => new Date(now + m * 60_000).toISOString();

const agenda: Agenda = {
  email: "moi@gmail.com",
  events: [
    {
      id: "passe",
      title: "Réunion finie",
      start: minutes(-120),
      end: minutes(-60),
      allDay: false,
      url: "https://calendar.google.com/passe",
    },
    {
      id: "suivant",
      title: "Point d'équipe",
      start: minutes(30),
      end: minutes(60),
      allDay: false,
      url: "https://calendar.google.com/suivant",
    },
    {
      id: "plus-tard",
      title: "Revue de la PR",
      start: minutes(180),
      end: minutes(240),
      allDay: false,
      url: "https://calendar.google.com/plus-tard",
    },
  ],
};

function tile(size: TileConfig["size"]): TileConfig {
  return { id: "calendar-1", kind: "calendar", title: "Agenda", size };
}

beforeEach(() => {
  backend = useFakeBackend({ calendar_agenda: agenda });
});

describe("fonctions", () => {
  it("décrit une journée entière sans heure de début", () => {
    const event: CalendarEvent = {
      id: "j",
      title: "Congés",
      start: "2026-12-05",
      end: "2026-12-06",
      allDay: true,
      url: "",
    };
    expect(startTime(event)).toBeNull();
    expect(isUpcoming(event, now)).toBe(true);
  });

  it("ne garde que les rendez-vous non terminés", () => {
    const upcoming = agenda.events.filter((event) => isUpcoming(event, now));
    expect(upcoming.map((event) => event.id)).toEqual(["suivant", "plus-tard"]);
  });
});

describe("CalendarTile", () => {
  it("affiche les rendez-vous à venir, sans ceux déjà terminés", async () => {
    render(CalendarTile, { tile: tile("8x8") });

    expect(await screen.findByText("Point d'équipe")).toBeTruthy();
    expect(screen.getByText("Revue de la PR")).toBeTruthy();
    expect(screen.queryByText("Réunion finie")).toBeNull();
    expect(screen.getByText("2")).toBeTruthy();
    expect(backend.callsTo("calendar_agenda")).toHaveLength(1);
  });

  it("ouvre un rendez-vous dans Google Agenda", async () => {
    render(CalendarTile, { tile: tile("8x4") });

    await fireEvent.click(await screen.findByText("Point d'équipe"));

    expect(backend.callsTo("launcher_launch")).toContainEqual({
      target: "https://calendar.google.com/suivant",
      args: "",
    });
  });

  it("en 1×1, n'affiche que le prochain rendez-vous", async () => {
    render(CalendarTile, { tile: tile("4x4") });

    expect(await screen.findByText("Point d'équipe")).toBeTruthy();
    expect(screen.queryByText("Revue de la PR")).toBeNull();
  });

  it("met en avant le prochain rendez-vous horaire, même après une journée entière", async () => {
    backend.set("calendar_agenda", {
      email: "moi@gmail.com",
      events: [
        {
          id: "journee",
          title: "Congés",
          start: "2099-01-01",
          end: "2099-01-02",
          allDay: true,
          url: "#",
        },
        ...agenda.events.slice(1),
      ],
    });
    render(CalendarTile, { tile: tile("4x4") });

    expect(await screen.findByText("Point d'équipe")).toBeTruthy();
    expect(screen.queryByText("Congés")).toBeNull();
  });

  it("met aussi en avant le prochain rendez-vous horaire dans la liste", async () => {
    backend.set("calendar_agenda", {
      email: "moi@gmail.com",
      events: [
        {
          id: "journee",
          title: "Congés",
          start: "2099-01-01",
          end: "2099-01-02",
          allDay: true,
          url: "#",
        },
        ...agenda.events.slice(1),
      ],
    });
    render(CalendarTile, { tile: tile("8x8") });

    const next = await screen.findByRole("button", { name: /Point d'équipe/ });
    expect(next.classList.contains("next")).toBe(true);
    expect(screen.getByRole("button", { name: /Congés/ }).classList.contains("next")).toBe(false);
  });

  it("indique qu'il n'y a plus rien à venir", async () => {
    backend.set("calendar_agenda", { email: "moi@gmail.com", events: [] });
    render(CalendarTile, { tile: tile("8x8") });

    expect(await screen.findByText("Plus de rendez-vous aujourd'hui.")).toBeTruthy();
  });

  it("invite à se connecter sans compte", async () => {
    backend.set("calendar_agenda", fail("not_connected", "pas de compte"));
    render(CalendarTile, { tile: tile("8x8") });

    await fireEvent.click(await screen.findByRole("button", { name: "Se connecter" }));

    expect(settingsScreen).toEqual({ open: true, section: "calendar" });
  });
});
