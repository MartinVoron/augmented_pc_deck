// Cours : prix et variation du jour de valeurs boursières et de cryptomonnaies
// (voir src-tauri/src/modules/bourse.rs).
import { call } from "../../tauri";

/** Le cours d'un symbole. Sans `price`, `error` dit pourquoi. */
export interface Quote {
  symbol: string;
  /** Nom court du service, vide si inconnu. */
  name: string;
  price: number | null;
  /** Variation depuis la clôture précédente, en %. */
  changePercent: number | null;
  /** Devise du cours (« USD », « EUR »…). */
  currency: string;
  error: string | null;
}

/** Nombre de symboles d'une tuile au plus. */
export const MAX_SYMBOLS = 10;

/** Valeurs d'une nouvelle tuile Cours. */
export const DEFAULT_SYMBOLS = ["BTC-USD", "ETH-USD", "AAPL", "MSFT"];

/** Intervalle de rafraîchissement : les cours bougent vite, sans excès. */
export const REFRESH_MS = 5 * 60_000;

export function fetchQuotes(symbols: string[]): Promise<Quote[]> {
  return call("bourse_quotes", { symbols });
}

/**
 * Lit une liste de symboles saisie : un par ligne ou séparés par des virgules.
 * Les doublons sont ignorés ; un symbole mal formé est renvoyé à part.
 */
export function parseSymbolList(text: string): {
  symbols: string[];
  rejected: string[];
  /** Vrai si la liste dépasse `MAX_SYMBOLS` (les symboles en trop sont ignorés). */
  truncated: boolean;
} {
  const symbols: string[] = [];
  const rejected: string[] = [];
  for (const raw of text.split(/[\r\n,;]+/)) {
    const symbol = raw.trim().toUpperCase();
    if (!symbol) continue;
    if (!/^[A-Z0-9.\-=^]{1,20}$/.test(symbol)) {
      rejected.push(symbol);
    } else if (!symbols.includes(symbol)) {
      symbols.push(symbol);
    }
  }
  return {
    symbols: symbols.slice(0, MAX_SYMBOLS),
    rejected,
    truncated: symbols.length > MAX_SYMBOLS,
  };
}

/** Variation en pourcentage signé : « +1,25 % », « −0,40 % ». */
export function formatChange(percent: number | null): string {
  if (percent === null || !Number.isFinite(percent)) return "—";
  const rounded = Math.round(percent * 100) / 100;
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  return `${sign}${Math.abs(rounded).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} %`;
}

/** Prix avec sa devise : « 64 210,50 USD ». Les petits cours gardent plus de décimales. */
export function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "—";
  const digits = Math.abs(price) < 1 ? 4 : 2;
  const amount = price.toLocaleString("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return currency ? `${amount} ${currency}` : amount;
}

/** Sens de la variation, pour la couleur : `up`, `down` ou `flat`. */
export function trend(percent: number | null): "up" | "down" | "flat" {
  if (percent === null || percent === 0) return "flat";
  return percent > 0 ? "up" : "down";
}
