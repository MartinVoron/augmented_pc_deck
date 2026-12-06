import { Terminal } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import ScriptsTile from "./ScriptsTile.svelte";
import ScriptsEditOptions from "./ScriptsEditOptions.svelte";

export const scriptsTile: TileDefinition = {
  title: "Scripts",
  accent: "success",
  icon: Terminal,
  Tile: ScriptsTile,
  EditOptions: ScriptsEditOptions,
};
