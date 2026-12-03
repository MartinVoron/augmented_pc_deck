import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMANDS } from "./commands";

/** Noms des commandes enregistrées côté Rust, lus dans `generate_handler![…]`. */
function rustCommands(): string[] {
  const source = readFileSync("src-tauri/src/lib.rs", "utf8");
  const list = source.match(/generate_handler!\[([^\]]*)\]/)?.[1] ?? "";
  // Chaque entrée est un chemin (`module::commande`) : on garde le nom de la commande.
  return list
    .split(",")
    .map((entry) => entry.trim().split("::").pop() ?? "")
    .filter((name) => name !== "")
    .sort();
}

describe("table des commandes", () => {
  it("décrit exactement les commandes enregistrées côté Rust", () => {
    expect(rustCommands().length).toBeGreaterThan(30);
    expect(Object.keys(COMMANDS).sort()).toEqual(rustCommands());
  });
});
