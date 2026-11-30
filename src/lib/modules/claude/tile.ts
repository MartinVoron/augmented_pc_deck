import { Bot } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import ClaudeTile from "./ClaudeTile.svelte";
import ClaudeSection from "./ClaudeSection.svelte";

export const claudeTile: TileDefinition = {
  title: "Claude",
  accent: "warning",
  icon: Bot,
  Tile: ClaudeTile,
  Settings: ClaudeSection,
};
