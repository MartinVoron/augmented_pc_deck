import { Newspaper } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import RssTile from "./RssTile.svelte";
import RssEditOptions from "./RssEditOptions.svelte";

export const rssTile: TileDefinition = {
  title: "Flux RSS",
  accent: "purple",
  icon: Newspaper,
  Tile: RssTile,
  EditOptions: RssEditOptions,
};
