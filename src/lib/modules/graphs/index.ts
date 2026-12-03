// Graphiques système : courbes en temps réel (processeur, mémoire, GPU, disque le plus chargé).
// Le processeur, la mémoire et les disques viennent de la tuile Processeur et mémoire
// (même collecte, voir ../processes) ; seul le GPU a sa propre commande (src-tauri/src/modules/graphs).
import { call } from "../../tauri";

export interface GpuUsage {
  name: string;
  /** Usage du GPU, en pourcentage ; `null` si le pilote ne le donne pas. */
  usage: number | null;
  memoryUsed: number | null;
  memoryTotal: number | null;
}

/** Mesure le GPU ; `null` si aucun GPU NVIDIA n'est lisible. */
export function getGpuUsage(): Promise<GpuUsage | null> {
  return call("graphs_gpu");
}

/** Mesures affichables, dans l'ordre d'affichage. */
export const GRAPH_METRICS = ["memory", "cpu", "gpu", "disk"] as const;
export type GraphMetric = (typeof GRAPH_METRICS)[number];

/** Nom de chaque mesure, comme affiché sur la tuile et dans ses options. */
export const GRAPH_METRIC_LABELS: Record<GraphMetric, string> = {
  memory: "Mémoire",
  cpu: "Processeur",
  gpu: "GPU",
  disk: "Disque le plus chargé",
};

/** Ajoute une mesure à l'historique et garde les `capacity` dernières. */
export function pushSample(history: number[], value: number, capacity: number): number[] {
  const next = [...history, value];
  return next.length > capacity ? next.slice(next.length - capacity) : next;
}
