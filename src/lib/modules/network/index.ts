// Réseau : débit de réception et d'émission, latence (voir src-tauri/src/modules/network).
import { call } from "../../tauri";

export interface NetworkTotals {
  /** Octets reçus depuis le démarrage, hors bouclage. */
  received: number;
  /** Octets émis depuis le démarrage, hors bouclage. */
  transmitted: number;
}

/** Compteurs réseau cumulés. */
export function getNetworkTotals(): Promise<NetworkTotals> {
  return call("network_totals");
}

/** Latence en millisecondes ; `null` si la connexion de test échoue. */
export function getLatency(): Promise<number | null> {
  return call("network_latency");
}

/** Débit en octets par seconde entre deux mesures ; `null` sans intervalle positif. */
export function rateBetween(previous: number, next: number, seconds: number): number | null {
  if (seconds <= 0 || next < previous) return null;
  return (next - previous) / seconds;
}

const KILO = 1000;
const MEGA = 1000 ** 2;
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Débit lisible : « 850 o/s », « 12,5 Ko/s », « 3,2 Mo/s ». */
export function formatRate(bytesPerSecond: number | null): string {
  if (bytesPerSecond === null) return "—";
  if (bytesPerSecond >= MEGA) return `${number.format(bytesPerSecond / MEGA)} Mo/s`;
  if (bytesPerSecond >= KILO) return `${number.format(bytesPerSecond / KILO)} Ko/s`;
  return `${Math.round(bytesPerSecond)} o/s`;
}

/** Latence lisible : « 23 ms ». */
export function formatLatency(ms: number | null): string {
  return ms === null ? "Hors ligne" : `${Math.round(ms)} ms`;
}

/** Latence au-delà de laquelle la courbe est pleine (0 à 100 %). */
export const LATENCY_FULL_SCALE_MS = 200;

/** Courbe de débit : chaque valeur en pourcentage du plus haut de la fenêtre (0 à 100). */
export function scaleToPeak(values: number[]): number[] {
  const peak = Math.max(1, ...values);
  return values.map((value) => (value / peak) * 100);
}

/** Courbe de latence : chaque valeur en pourcentage de `LATENCY_FULL_SCALE_MS`. */
export function scaleLatency(values: number[]): number[] {
  return values.map((ms) => (ms / LATENCY_FULL_SCALE_MS) * 100);
}
