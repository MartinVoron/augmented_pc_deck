import { SquareKanban } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import TrelloTile from "./TrelloTile.svelte";
import TrelloSection from "./TrelloSection.svelte";

export const trelloTile: TileDefinition = {
  title: "Tickets assignés",
  accent: "accent",
  icon: SquareKanban,
  Tile: TrelloTile,
  Settings: TrelloSection,
};
