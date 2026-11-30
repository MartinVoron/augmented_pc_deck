import { Rocket } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import LauncherTile from "./LauncherTile.svelte";
import LauncherEditOptions from "./LauncherEditOptions.svelte";

export const launcherTile: TileDefinition = {
  title: "Raccourcis",
  accent: "accent",
  icon: Rocket,
  Tile: LauncherTile,
  EditOptions: LauncherEditOptions,
};
