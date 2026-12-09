// Alertes : notifications Windows des autres applications, reçues par le Rust
// (voir src-tauri/src/modules/alerts.rs).
import { call } from "../../tauri";

/** Événement envoyé à chaque nouvelle alerte. */
export const ALERT_EVENT = "alert-received";

/** Une notification d'une autre application. */
export interface Alert {
  id: number;
  /** Nom affiché de l'application. */
  app: string;
  title: string;
  body: string;
  /** Heure de réception, en millisecondes depuis 1970. */
  receivedAt: number;
}

/** Alertes récentes, de la plus récente à la plus ancienne. */
export function alertsRecent(): Promise<Alert[]> {
  return call("alerts_recent");
}
