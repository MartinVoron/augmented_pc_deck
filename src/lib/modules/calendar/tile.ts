import { CalendarDays } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import CalendarTile from "./CalendarTile.svelte";
import CalendarSection from "./CalendarSection.svelte";

export const calendarTile: TileDefinition = {
  title: "Agenda",
  accent: "accent",
  icon: CalendarDays,
  Tile: CalendarTile,
  Settings: CalendarSection,
};
