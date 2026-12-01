// Aide aux tests vitest : branche `invoke` de Tauri sur le faux moteur partagé.
//
// Dans le fichier de test, remplacer d'abord le module de Tauri (vitest le remonte en tête) :
//   vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
// puis, avant chaque test : `const backend = useFakeBackend({ … réponses à changer … })`.

import { invoke } from "@tauri-apps/api/core";
import { vi } from "vitest";
import type { TileConfig } from "../grid/defaultLayout";
import type { Config } from "../modules/settings";
import { createFakeBackend, defaultConfig, type FakeBackend, type Overrides } from "./fakeBackend";

/**
 * Crée un faux moteur et lui confie `invoke`.
 * `config` remplace des sections de la configuration de départ (`defaultConfig()`).
 */
export function useFakeBackend(
  overrides: Overrides = {},
  config: Partial<Config> = {},
): FakeBackend {
  const backend = createFakeBackend(overrides, { ...defaultConfig(), ...config });
  vi.mocked(invoke)
    .mockReset()
    .mockImplementation((cmd, args) => backend.invoke(cmd, args as Record<string, unknown>));
  return backend;
}

/** Disposition d'une seule page qui contient `tiles`, à passer en `config`. */
export function onePage(tiles: TileConfig[]): Pick<Config, "layout"> {
  return { layout: { pages: [{ id: "page-1", name: "Principal", tiles }] } };
}
