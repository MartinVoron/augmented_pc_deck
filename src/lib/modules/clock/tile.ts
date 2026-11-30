import { Clock } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import ClockTile from "./ClockTile.svelte";
import ClockEditOptions from "./ClockEditOptions.svelte";

export const clockTile: TileDefinition = {
  title: "Horloge",
  accent: "accent",
  icon: Clock,
  Tile: ClockTile,
  EditOptions: ClockEditOptions,
};
