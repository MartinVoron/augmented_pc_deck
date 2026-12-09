// Trello : connexion avec une clé et un jeton, puis cartes assignées
// (voir src-tauri/src/modules/trello.rs).
import { call } from "../../tauri";
import { clampRefreshMinutes as clamp } from "../../refresh";

export { MAX_REFRESH_MINUTES, MIN_REFRESH_MINUTES } from "../../refresh";

/** Compte Trello connecté. */
export interface TrelloAccount {
  username: string;
  fullName: string | null;
}

/** Page où Trello donne la clé et permet de créer un jeton. */
export const KEY_URL = "https://trello.com/app-key";

/** Vérifie la clé et le jeton auprès de Trello, puis les enregistre s'ils sont acceptés. */
export function connectTrello(key: string, token: string): Promise<TrelloAccount> {
  return call("trello_connect", { key, token });
}

/** Compte connecté, ou `null` si aucun identifiant n'est enregistré. */
export function getTrelloAccount(): Promise<TrelloAccount | null> {
  return call("trello_account");
}

/** Supprime la clé et le jeton. */
export function disconnectTrello(): Promise<void> {
  return call("trello_disconnect");
}

/** Une carte assignée. */
export interface TrelloCard {
  name: string;
  /** Tableau qui contient la carte. */
  board: string;
  /** Page de la carte dans Trello. */
  url: string;
  /** Échéance (ISO 8601), ou `null`. */
  due: string | null;
  /** Dernière activité (ISO 8601). */
  updatedAt: string;
}

/** Cartes assignées : les plus récentes, et leur nombre total. */
export interface TrelloCards {
  cards: TrelloCard[];
  total: number;
}

/** Intervalle de rafraîchissement par défaut, en minutes. */
export const DEFAULT_REFRESH_MINUTES = 5;

/** Ramène un intervalle saisi dans les limites (5 min s'il est illisible). */
export function clampRefreshMinutes(minutes: number | undefined): number {
  return clamp(minutes, DEFAULT_REFRESH_MINUTES);
}

/** Cartes assignées, les plus récentes d'abord. */
export function getCards(): Promise<TrelloCards> {
  return call("trello_cards");
}
