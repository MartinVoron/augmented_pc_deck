// API personnalisée : la donnée JSON d'une adresse https (voir src-tauri/src/modules/api.rs).
import { call } from "../../tauri";

/** Intervalle de rafraîchissement de la donnée. */
export const REFRESH_MS = 5 * 60_000;

export function fetchApi(url: string): Promise<unknown> {
  return call("api_fetch", { url });
}

/** Morceaux d'un chemin pointé : `items.0.name` → `["items", "0", "name"]` ; vide = racine. */
function segments(path: string): string[] {
  const trimmed = path.trim();
  return trimmed === "" ? [] : trimmed.split(".").map((part) => part.trim());
}

/** Vrai si le chemin est vide ou n'a aucun morceau vide (pas de `a..b`). */
export function isValidPath(path: string): boolean {
  return segments(path).every((part) => part !== "");
}

/** Valeur au chemin pointé, ou `undefined` si ce chemin n'existe pas dans la réponse. */
export function valueAt(json: unknown, path: string): unknown {
  let current: unknown = json;
  for (const key of segments(path)) {
    if (current === null || typeof current !== "object" || !Object.hasOwn(current, key)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** Valeur affichée : nombres à la française, « Oui » / « Non », objets et listes en JSON. */
export function formatValue(value: unknown): string {
  if (typeof value === "number") return number.format(value);
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (typeof value === "string") return value;
  return JSON.stringify(value) ?? "—";
}

/** Nom de la tuile : son libellé s'il existe, sinon le nom de l'hôte de l'adresse. */
export function displayName(url: string, label?: string): string {
  const named = label?.trim();
  if (named) return named;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
