import { ChartLine } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import GraphsTile from "./GraphsTile.svelte";

export const graphsTile: TileDefinition = {
  title: "Graphiques système",
  accent: "purple",
  icon: ChartLine,
  Tile: GraphsTile,
};
