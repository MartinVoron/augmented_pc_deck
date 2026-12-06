// Pages de tuiles : modèles prédéfinis, ajout, renommage, rangement et suppression.
import type { PageConfig, TileConfig, TileKind } from "./defaultLayout";
import { allTiles, newTileId } from "./layout";
import { TILES } from "./registry";
import type { TileSize } from "./types";

/** Modèle de page : un nom et des tuiles déjà placées. */
export interface PageTemplate {
  id: string;
  name: string;
  description: string;
  tiles: { kind: TileKind; size: TileSize }[];
}

/** Modèles proposés pour une nouvelle page. */
export const PAGE_TEMPLATES: PageTemplate[] = [
  {
    id: "travail",
    name: "Travail",
    description: "GitHub, Gmail, Claude, tâches et raccourcis",
    tiles: [
      { kind: "github", size: "8x4" },
      { kind: "gmail", size: "8x4" },
      { kind: "claude", size: "8x4" },
      { kind: "todos", size: "8x8" },
      { kind: "launcher", size: "8x4" },
    ],
  },
  {
    id: "systeme",
    name: "Système",
    description: "Processeur et mémoire, minuteurs et raccourcis",
    tiles: [
      { kind: "processes", size: "8x8" },
      { kind: "timers", size: "8x4" },
      { kind: "launcher", size: "8x4" },
    ],
  },
  {
    id: "detente",
    name: "Détente",
    description: "Musique, météo et horloge",
    tiles: [
      { kind: "music", size: "8x8" },
      { kind: "clock", size: "8x4" },
      { kind: "weather", size: "8x4" },
    ],
  },
  {
    id: "focus",
    name: "Concentration",
    description: "Minuteurs (Pomodoro), tâches et horloge",
    tiles: [
      { kind: "timers", size: "8x8" },
      { kind: "todos", size: "8x8" },
      { kind: "clock", size: "8x4" },
    ],
  },
  { id: "vide", name: "Page vide", description: "Ajoutez vos tuiles une à une", tiles: [] },
];

/** Longueur maximale d'un nom de page (il doit tenir dans un onglet). */
export const MAX_PAGE_NAME = 30;

/** Nom propre : espaces retirés, longueur bornée, « Page » s'il est vide. */
export function cleanPageName(name: string): string {
  return name.trim().slice(0, MAX_PAGE_NAME).trim() || "Page";
}

/** Ajoute une page à la fin (avant la page de l'encoche), à partir d'un modèle. Renvoie les pages et la nouvelle page. */
export function addPage(
  pages: PageConfig[],
  template: PageTemplate,
  name = template.name,
  reserved: { id: string }[] = [],
): { pages: PageConfig[]; page: PageConfig } {
  let n = pages.length + 1;
  while (pages.some((p) => p.id === `page-${n}`)) n++;
  const taken: { id: string }[] = [...allTiles(pages), ...reserved];
  const tiles: TileConfig[] = template.tiles.map(({ kind, size }) => {
    const tile: TileConfig = { id: newTileId(taken, kind), kind, title: TILES[kind].title, size };
    taken.push(tile);
    return tile;
  });
  const page = { id: `page-${n}`, name: cleanPageName(name), tiles };
  // La page de l'encoche reste la dernière si elle l'était.
  const end = pages.at(-1)?.notch ? pages.length - 1 : pages.length;
  return { pages: [...pages.slice(0, end), page, ...pages.slice(end)], page };
}

export function renamePage(pages: PageConfig[], id: string, name: string): PageConfig[] {
  return pages.map((page) => (page.id === id ? { ...page, name: cleanPageName(name) } : page));
}

/** Nombre de pages de la fenêtre normale : toutes, sauf celle de l'encoche. */
export function regularPages(pages: { notch?: boolean }[]): number {
  return pages.filter((page) => !page.notch).length;
}

/**
 * Supprime une page ; l'écran d'accueil, la page de l'encoche et la dernière page
 * restante ne peuvent pas l'être.
 */
export function removePage(pages: PageConfig[], id: string): PageConfig[] {
  if (
    regularPages(pages) <= 1 ||
    pages.some((page) => page.id === id && (page.home || page.notch))
  ) {
    return pages;
  }
  return pages.filter((page) => page.id !== id);
}

/** Déplace une page d'un cran vers la gauche (-1) ou la droite (+1). */
export function movePage(pages: PageConfig[], id: string, offset: -1 | 1): PageConfig[] {
  const from = pages.findIndex((page) => page.id === id);
  const to = from + offset;
  if (from === -1 || to < 0 || to >= pages.length) return pages;
  const result = [...pages];
  [result[from], result[to]] = [result[to], result[from]];
  return result;
}

/**
 * Couleurs du thème proposées aux pages, dans l'ordre : la variable CSS (elle suit le thème)
 * et sa valeur en Sombre, affichée dans le sélecteur de couleur.
 */
const PAGE_COLORS = [
  { variable: "--color-accent", hex: "#7ce0ff" },
  { variable: "--color-success", hex: "#3ddc84" },
  { variable: "--color-warning", hex: "#ffb340" },
  { variable: "--color-danger", hex: "#ff6961" },
  { variable: "--color-purple", hex: "#c084fc" },
];

/** Rang de la couleur par défaut d'une page, tiré de son identifiant (stable). */
function defaultColorOf(page: { id: string }) {
  const hash = [...page.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return PAGE_COLORS[hash % PAGE_COLORS.length];
}

/**
 * Couleur de l'icône d'une page dans le rail : celle choisie, sinon une couleur du thème
 * tirée du nom de la page (stable, sans être la même pour toutes les pages).
 */
export function pageColor(page: { id: string; color?: string }): string {
  return page.color ?? `var(${defaultColorOf(page).variable})`;
}

/** Valeur hexadécimale affichée dans le sélecteur de couleur d'une page. */
export function pageColorHex(page: { id: string; color?: string }): string {
  return page.color?.startsWith("#") ? page.color : defaultColorOf(page).hex;
}

/**
 * Lettres qui représentent une page dans le rail : l'initiale d'un nom d'un mot,
 * les initiales des deux premiers mots sinon (« Mes jeux » → « MJ »).
 */
export function pageInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
}
