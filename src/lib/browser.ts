import { call } from "./tauri";

/**
 * Ouvre une adresse web dans le navigateur par défaut. Seules les adresses `https://`
 * passent : `launcher_launch` ouvrirait sinon n'importe quel schéma (`file:`, `ms-…:`).
 */
export function openInBrowser(url: string): Promise<void> {
  if (!isWebAddress(url)) {
    return Promise.reject(new Error(`Adresse refusée : ${url}`));
  }
  return call("launcher_launch", { target: url, args: "" });
}

/** Vrai pour une adresse `https://` valide. */
export function isWebAddress(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}
