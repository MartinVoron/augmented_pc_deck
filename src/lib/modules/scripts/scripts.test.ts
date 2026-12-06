import { describe, expect, it } from "vitest";
import type { Script } from ".";
import { newScriptId, removeScript, saveScript } from "./scripts";

const base: Script[] = [{ id: "script-1", name: "Sauvegarde", command: "sauvegarde.bat" }];

describe("scripts", () => {
  it("propose un identifiant libre", () => {
    expect(newScriptId([])).toBe("script-1");
    expect(newScriptId(base)).toBe("script-2");
  });

  it("ajoute un script et retire les espaces inutiles", () => {
    const result = saveScript(base, {
      id: "script-2",
      name: "  Build  ",
      command: " npm ",
      args: " run build ",
    });
    expect(result[1]).toEqual({ id: "script-2", name: "Build", command: "npm", args: "run build" });
  });

  it("n'enregistre pas d'arguments vides", () => {
    const [, added] = saveScript(base, { id: "script-2", name: "Git", command: "git", args: "  " });
    expect(added).toEqual({ id: "script-2", name: "Git", command: "git" });
  });

  it("remplace le script qui a le même identifiant", () => {
    const result = saveScript(base, { id: "script-1", name: "Nouveau", command: "x.exe" });
    expect(result).toEqual([{ id: "script-1", name: "Nouveau", command: "x.exe" }]);
  });

  it("supprime un script", () => {
    expect(removeScript(base, "script-1")).toEqual([]);
  });
});
