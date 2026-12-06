import { Network } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import NetworkTile from "./NetworkTile.svelte";

export const networkTile: TileDefinition = {
  title: "Réseau",
  accent: "accent",
  icon: Network,
  Tile: NetworkTile,
};
