// Flux : une source de données qu'une tuile interroge à intervalle régulier
// (GitHub, Gmail, météo). Voir « Flux » dans GLOSSARY.md.
import { untrack } from "svelte";
import { poll } from "./polling";
import type { AppError } from "./tauri";

/** Où en est le flux. */
export type FeedStatus = "loading" | "ok" | "disconnected" | "error";

/** État d'un flux, lu par la tuile. */
export interface Feed<T> {
  readonly status: FeedStatus;
  /** Dernières données reçues, gardées si une actualisation échoue ensuite. */
  readonly data: T | null;
  /** Message de la dernière erreur, vide après une réussite. */
  readonly error: string;
  /** Une requête est en cours (premier chargement ou actualisation). */
  readonly loading: boolean;
  /** Heure de la dernière réussite, en millisecondes. */
  readonly updatedAt: number | null;
  /** Heure courante, mise à jour toutes les 30 s pour les « il y a … ». */
  readonly now: number;
  /** Relance une requête tout de suite. */
  refresh(): Promise<void>;
}

/**
 * Crée un flux, à appeler pendant l'initialisation d'un composant.
 * `load` récupère les données ; `intervalMs` donne le délai entre deux requêtes
 * et peut changer (réglage) : le rafraîchissement repart alors avec le nouveau délai.
 * `key`, facultatif, nomme ce que les données décrivent (la ville d'une météo…) :
 * quand il change, le flux recharge tout de suite.
 */
export function createFeed<T>(
  load: () => Promise<T>,
  intervalMs: () => number,
  key?: () => unknown,
): Feed<T> {
  let status = $state<FeedStatus>("loading");
  let data = $state<T | null>(null);
  let updatedAt = $state<number | null>(null);
  let error = $state("");
  let loading = $state(false);
  let now = $state(Date.now());

  async function refresh() {
    loading = true;
    try {
      data = await load();
      status = "ok";
      error = "";
      updatedAt = Date.now();
    } catch (e) {
      status = (e as AppError).code === "not_connected" ? "disconnected" : "error";
      error = (e as Error).message;
    } finally {
      loading = false;
      now = Date.now();
    }
  }

  $effect(() => {
    const ms = intervalMs();
    key?.();
    return untrack(() => poll(refresh, ms));
  });

  // Fait avancer les « il y a … » sans refaire de requête.
  $effect(() => {
    const interval = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(interval);
  });

  return {
    get status() {
      return status;
    },
    get data() {
      return data;
    },
    get error() {
      return error;
    },
    get loading() {
      return loading;
    },
    get updatedAt() {
      return updatedAt;
    },
    get now() {
      return now;
    },
    refresh,
  };
}
