import { Braces } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import ApiTile from "./ApiTile.svelte";
import ApiEditOptions from "./ApiEditOptions.svelte";

export const apiTile: TileDefinition = {
  title: "API personnalisée",
  accent: "success",
  icon: Braces,
  Tile: ApiTile,
  EditOptions: ApiEditOptions,
};
