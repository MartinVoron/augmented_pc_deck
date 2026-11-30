import { GitPullRequest } from "@lucide/svelte";
import type { TileDefinition } from "../../grid/tileDefinition";
import GithubTile from "./GithubTile.svelte";
import GithubSection from "./GithubSection.svelte";

export const githubTile: TileDefinition = {
  title: "GitHub",
  accent: "purple",
  icon: GitPullRequest,
  Tile: GithubTile,
  Settings: GithubSection,
};
