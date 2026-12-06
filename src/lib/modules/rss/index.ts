// Flux RSS : titres des derniers articles de sites favoris (voir src-tauri/src/modules/rss.rs).
import { call } from "../../tauri";
import { isWebAddress } from "../../browser";

/** Un article d'un flux. */
export interface FeedItem {
  title: string;
  /** Adresse de l'article ; vide si le flux n'en donne pas. */
  link: string;
  /** Date telle qu'écrite dans le flux, ou `null`. */
  published: string | null;
}

/** Résultat de la lecture d'un flux. */
export interface Feed {
  url: string;
  /** Nom du site. */
  title: string;
  items: FeedItem[];
  /** Pourquoi le flux n'a pas pu être lu. */
  error: string | null;
}

/** Nombre de flux d'une tuile au plus. */
export const MAX_FEEDS = 10;

/** Intervalle de rafraîchissement : les titres changent peu vite. */
export const REFRESH_MS = 15 * 60_000;

export function fetchFeeds(urls: string[]): Promise<Feed[]> {
  return call("rss_fetch", { urls });
}

/**
 * Lit une liste d'adresses saisie, une par ligne. Les lignes vides et les doublons
 * sont ignorés ; une adresse qui n'est pas `https://` est renvoyée à part.
 */
export function parseFeedList(text: string): { urls: string[]; rejected: string[] } {
  const urls: string[] = [];
  const rejected: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (!isWebAddress(line)) {
      rejected.push(line);
    } else if (!urls.includes(line)) {
      urls.push(line);
    }
  }
  return { urls: urls.slice(0, MAX_FEEDS), rejected };
}

/** Un article affiché, avec le nom de son site et sa date en nombre (pour trier). */
export interface Headline {
  key: string;
  site: string;
  title: string;
  link: string;
  published: string | null;
  time: number;
}

/**
 * Articles de tous les flux, du plus récent au plus ancien. Les articles sans date
 * gardent l'ordre des flux, après les datés.
 */
export function headlines(feeds: Feed[]): Headline[] {
  const all: Headline[] = [];
  for (const feed of feeds) {
    feed.items.forEach((item, index) => {
      const time = item.published ? Date.parse(item.published) : Number.NaN;
      all.push({
        key: `${feed.url}#${index}`,
        site: feed.title,
        title: item.title,
        link: item.link,
        published: item.published,
        time: Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY,
      });
    });
  }
  return all.sort((a, b) => b.time - a.time);
}
