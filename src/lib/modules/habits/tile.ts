import { ListChecks } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import HabitsTile from "./HabitsTile.svelte";

export const habitsTile: TileDefinition = {
  title: "Habitudes",
  accent: "success",
  icon: ListChecks,
  Tile: HabitsTile,
};
