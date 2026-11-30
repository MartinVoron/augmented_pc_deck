import { Timer } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import TimersTile from "./TimersTile.svelte";

export const timersTile: TileDefinition = {
  title: "Minuteurs",
  accent: "warning",
  icon: Timer,
  Tile: TimersTile,
};
