import { Briefcase } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import SuiviTile from "./SuiviTile.svelte";

export const suiviTile: TileDefinition = {
  title: "Temps par projet",
  accent: "success",
  icon: Briefcase,
  Tile: SuiviTile,
};
