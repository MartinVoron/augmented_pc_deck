import { invoke } from "@tauri-apps/api/core";
import type { CommandArgs, CommandName, CommandResult } from "./commands";

/**
 * Erreur renvoyée par une commande Tauri (voir `src-tauri/src/error.rs`).
 * `code` est stable et sert au code ; `message` est en français, prêt à afficher.
 */
export class AppError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

function toAppError(raw: unknown): AppError {
  if (typeof raw === "object" && raw !== null && "code" in raw && "message" in raw) {
    return new AppError(String(raw.code), String(raw.message));
  }
  return new AppError("other", String(raw));
}

/**
 * Appelle une commande Tauri. Toute l'interface passe par cette fonction
 * plutôt que par `invoke` directement, pour recevoir des erreurs homogènes.
 * Le nom, les arguments et le résultat viennent de la table des commandes
 * (`commands.ts`) : une commande inconnue ou de mauvais arguments ne compilent pas.
 */
export async function call<K extends CommandName>(
  command: K,
  ...args: CommandArgs<K> extends undefined ? [] : [CommandArgs<K>]
): Promise<CommandResult<K>> {
  try {
    return await invoke<CommandResult<K>>(command, args[0] as Record<string, unknown> | undefined);
  } catch (raw) {
    throw toAppError(raw);
  }
}
