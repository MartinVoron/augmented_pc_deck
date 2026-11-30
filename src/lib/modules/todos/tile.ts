import { ListTodo } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import TodosTile from "./TodosTile.svelte";

export const todosTile: TileDefinition = {
  title: "Tâches",
  accent: "accent",
  icon: ListTodo,
  Tile: TodosTile,
};
