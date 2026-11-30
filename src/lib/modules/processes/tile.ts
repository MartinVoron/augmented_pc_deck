import { Cpu } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import ProcessesTile from "./ProcessesTile.svelte";

export const processesTile: TileDefinition = {
  title: "Processeur et mémoire",
  accent: "success",
  icon: Cpu,
  Tile: ProcessesTile,
};
