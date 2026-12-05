// Agenda du jour (#350) : la tuile liste les rendez-vous à venir, sans ceux déjà
// terminés, et un clic ouvre le rendez-vous dans Google Agenda.

import type { TileConfig } from "../src/lib/grid/defaultLayout";
import type { TileSize } from "../src/lib/grid/types";
import { defaultConfig } from "../src/lib/testing/fakeBackend";
import { expect, test } from "./fixtures";

const now = Date.now();
const at = (minutes: number) => new Date(now + minutes * 60e3).toISOString();

function agendaConfig(size: TileSize) {
  const config = defaultConfig();
  config.layout.pages = [
    {
      id: "accueil",
      name: "Accueil",
      home: true,
      tiles: [{ id: "calendar-1", kind: "calendar", title: "Agenda", size } as TileConfig],
    },
  ];
  return config;
}

test.use({
  tauri: {
    settings_get: agendaConfig("8x4"),
    calendar_agenda: {
      email: "moi@example.com",
      events: [
        {
          id: "passe",
          title: "Réunion finie",
          start: at(-120),
          end: at(-60),
          allDay: false,
          url: "#",
        },
        {
          id: "suivant",
          title: "Point d'équipe",
          start: at(30),
          end: at(60),
          allDay: false,
          url: "#",
        },
        {
          id: "journee",
          title: "Congés",
          start: "2026-12-05",
          end: "2026-12-06",
          allDay: true,
          url: "#",
        },
      ],
    },
  },
});

test("affiche les rendez-vous à venir de la journée", async ({ page }) => {
  await page.goto("/");

  const agenda = page.getByRole("region", { name: "Agenda" });
  await expect(agenda.getByText("Point d'équipe", { exact: true })).toBeVisible();
  await expect(agenda.getByText("Congés", { exact: true })).toBeVisible();
  await expect(agenda.getByText("Réunion finie", { exact: true })).toBeHidden();
});
