import { Music } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import MusicTile from "./MusicTile.svelte";

export const musicTile: TileDefinition = {
  title: "Musique",
  accent: "purple",
  icon: Music,
  Tile: MusicTile,
};
