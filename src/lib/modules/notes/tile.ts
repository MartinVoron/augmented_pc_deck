import { StickyNote } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import NotesTile from "./NotesTile.svelte";

export const notesTile: TileDefinition = {
  title: "Bloc-notes",
  accent: "warning",
  icon: StickyNote,
  Tile: NotesTile,
};
