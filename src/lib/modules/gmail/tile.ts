import { Mail } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import GmailTile from "./GmailTile.svelte";
import GmailSection from "./GmailSection.svelte";

export const gmailTile: TileDefinition = {
  title: "Gmail",
  accent: "danger",
  icon: Mail,
  Tile: GmailTile,
  Settings: GmailSection,
};
