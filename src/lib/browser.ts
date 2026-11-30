import { call } from "./tauri";

/** Ouvre une adresse web dans le navigateur par défaut. */
export function openInBrowser(url: string): Promise<void> {
  return call<void>("launcher_launch", { target: url, args: "" });
}
