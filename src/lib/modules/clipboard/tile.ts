import { ClipboardList } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import ClipboardTile from "./ClipboardTile.svelte";

export const clipboardTile: TileDefinition = {
  title: "Presse-papiers",
  accent: "accent",
  icon: ClipboardList,
  Tile: ClipboardTile,
};
