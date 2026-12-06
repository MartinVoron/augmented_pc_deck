import { TrendingUp } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import BourseTile from "./BourseTile.svelte";
import BourseEditOptions from "./BourseEditOptions.svelte";

export const bourseTile: TileDefinition = {
  title: "Cours",
  accent: "accent",
  icon: TrendingUp,
  Tile: BourseTile,
  EditOptions: BourseEditOptions,
};
