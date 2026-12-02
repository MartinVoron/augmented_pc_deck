// Couleur de marque de la source qui joue : le trait de progression de l'encoche la prend
// (rouge YouTube, vert Spotify…). L'encoche reste noire dans tous les thèmes : chaque
// couleur est choisie pour rester lisible sur du noir.
import type { NowPlaying } from "./index";

export interface SourceBrand {
  name: string;
  color: string;
}

/** Couleur d'une source inconnue : le vert de l'égaliseur. */
export const DEFAULT_SOURCE_COLOR = "#30d158";

/**
 * Marques connues, de la plus précise à la plus large (« YouTube Music » avant
 * « YouTube »). Chaque motif se cherche dans le site puis dans le nom de l'application.
 */
const BRANDS: readonly { pattern: RegExp; name: string; color: string }[] = [
  { pattern: /youtube music|music\.youtube/, name: "YouTube Music", color: "#ff0033" },
  { pattern: /youtube|youtu\.be/, name: "YouTube", color: "#ff0033" },
  { pattern: /spotify/, name: "Spotify", color: "#1ed760" },
  { pattern: /deezer/, name: "Deezer", color: "#a238ff" },
  { pattern: /apple music|music\.apple|applemusic|itunes/, name: "Apple Music", color: "#fa2d48" },
  { pattern: /soundcloud/, name: "SoundCloud", color: "#ff5500" },
  { pattern: /twitch/, name: "Twitch", color: "#9146ff" },
  { pattern: /netflix/, name: "Netflix", color: "#e50914" },
  { pattern: /tidal/, name: "Tidal", color: "#ffffff" },
  { pattern: /amazon music|music\.amazon/, name: "Amazon Music", color: "#25d1da" },
  { pattern: /prime ?video/, name: "Prime Video", color: "#1a98ff" },
  { pattern: /disney\+|disneyplus/, name: "Disney+", color: "#3d7bff" },
  { pattern: /crunchyroll/, name: "Crunchyroll", color: "#f47521" },
  { pattern: /bandcamp/, name: "Bandcamp", color: "#1da0c3" },
  { pattern: /\bplex\b/, name: "Plex", color: "#e5a00d" },
  { pattern: /\bvlc\b/, name: "VLC", color: "#ff8800" },
];

/** Marque reconnue d'après le site (navigateur) puis l'application, ou `null`. */
export function sourceBrand(track: Pick<NowPlaying, "source" | "site">): SourceBrand | null {
  for (const text of [track.site, track.source]) {
    const lower = text?.toLowerCase();
    if (!lower) continue;
    const brand = BRANDS.find(({ pattern }) => pattern.test(lower));
    if (brand) return { name: brand.name, color: brand.color };
  }
  return null;
}

/** Couleur du trait de progression pour ce morceau. */
export function sourceColor(track: Pick<NowPlaying, "source" | "site">): string {
  return sourceBrand(track)?.color ?? DEFAULT_SOURCE_COLOR;
}
