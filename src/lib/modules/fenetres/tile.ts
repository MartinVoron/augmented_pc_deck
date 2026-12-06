import { LayoutGrid } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import FenetresTile from "./FenetresTile.svelte";

export const fenetresTile: TileDefinition = {
  title: "Fenêtres",
  accent: "accent",
  icon: LayoutGrid,
  Tile: FenetresTile,
};
