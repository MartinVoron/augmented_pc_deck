import { CloudSun } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import WeatherTile from "./WeatherTile.svelte";
import WeatherEditOptions from "./WeatherEditOptions.svelte";

export const weatherTile: TileDefinition = {
  title: "Météo",
  accent: "accent",
  icon: CloudSun,
  Tile: WeatherTile,
  EditOptions: WeatherEditOptions,
};
