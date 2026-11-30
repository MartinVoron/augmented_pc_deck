// Ce qu'un module apporte au tableau de bord quand il fournit un type de tuile.
import type { Component } from "svelte";
import type { TileConfig } from "./defaultLayout";
import type { TileAccent } from "./types";

/** Description d'un type de tuile, déclarée dans le dossier de son module. */
export interface TileDefinition {
  /** Nom par défaut d'une nouvelle tuile, aussi utilisé pour sa section de réglages. */
  title: string;
  /** Couleur d'accent de la tuile (voir `src/lib/theme.css`). */
  accent: TileAccent;
  /** Icône commune du module (jeu d'icônes Lucide). */
  icon: Component<{ size?: number | string }>;
  /** Contenu de la tuile hors du mode édition. */
  Tile: Component<{ tile: TileConfig }>;
  /** Options propres au module, affichées sur la tuile en mode édition. */
  EditOptions?: Component<{ tile: TileConfig }>;
  /** Section du module dans l'écran des paramètres (absente : pas de section). */
  Settings?: Component;
}
