// Branche les tests Playwright sur le faux moteur partagé (src/lib/testing/fakeBackend.ts).
//
// L'interface appelle le Rust par `window.__TAURI_INTERNALS__.invoke`. Dans le navigateur,
// cet objet n'existe pas : on l'installe avant le chargement de la page. Il transmet chaque
// appel au faux moteur, qui tourne côté Node (`page.exposeFunction`) : les tests vitest et
// Playwright utilisent ainsi le même code. Seuls les évènements restent dans la page.

import type { Page } from "@playwright/test";
import type { Config } from "../src/lib/modules/settings";
import {
  createFakeBackend,
  type FakeBackend,
  type FakeCall,
  type Overrides,
} from "../src/lib/testing/fakeBackend";

export type { Overrides as MockResponses };
export type MockCall = FakeCall;

/** Faux moteur de chaque page : il survit aux rechargements, comme le fichier config.json. */
const backends = new WeakMap<Page, FakeBackend>();

/**
 * Installe le faux moteur dans la page, avant tout chargement.
 * `overrides` remplace des réponses ; `fail(code, message)` fait échouer une commande.
 */
export async function installTauriMock(page: Page, overrides: Overrides = {}): Promise<void> {
  const backend = createFakeBackend(overrides);
  backends.set(page, backend);
  await page.exposeFunction(
    "__fakeInvoke",
    (cmd: string, args: Record<string, unknown> | undefined) =>
      backend.invoke(cmd, args).then(
        (value) => ({ value }),
        (error: unknown) => ({ error }),
      ),
  );
  await page.addInitScript(() => {
    type Answer = { value?: unknown; error?: unknown };
    const fakeInvoke = (
      window as unknown as {
        __fakeInvoke(cmd: string, args: unknown): Promise<Answer>;
      }
    ).__fakeInvoke;
    const callbacks = new Map<number, (data: unknown) => void>();
    const listeners = new Map<string, number[]>();
    let nextId = 1;

    async function invoke(cmd: string, args: Record<string, unknown> = {}) {
      // Sélecteurs de fichiers : le test choisit le chemin via window.__dialogPath.
      if (cmd === "plugin:dialog|open" || cmd === "plugin:dialog|save") {
        return (window as unknown as { __dialogPath?: string | null }).__dialogPath ?? null;
      }
      if (cmd === "plugin:event|listen") {
        const list = listeners.get(String(args.event)) ?? [];
        list.push(Number(args.handler));
        listeners.set(String(args.event), list);
        return Number(args.handler);
      }
      // Tauri transmet les données en JSON (les objets réactifs de Svelte passent ainsi).
      const answer = await fakeInvoke(cmd, JSON.parse(JSON.stringify(args)));
      if ("error" in answer) throw answer.error;
      return answer.value;
    }

    Object.assign(window, {
      __TAURI_INTERNALS__: {
        metadata: {
          currentWindow: { label: "main" },
          currentWebview: { windowLabel: "main", label: "main" },
        },
        invoke,
        transformCallback(callback: (data: unknown) => void) {
          const id = nextId++;
          callbacks.set(id, callback);
          return id;
        },
        unregisterCallback(id: number) {
          callbacks.delete(id);
        },
        convertFileSrc: (path: string) => path,
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: {
        unregisterListener(event: string, id: number) {
          listeners.set(
            event,
            (listeners.get(event) ?? []).filter((handler) => handler !== id),
          );
        },
      },
      __TAURI_MOCK__: {
        /** Envoie un évènement du Rust vers l'interface. */
        emit(event: string, payload: unknown) {
          for (const handler of listeners.get(event) ?? []) {
            callbacks.get(handler)?.({ event, id: handler, payload });
          }
        },
      },
    });
  });
}

function backendOf(page: Page): FakeBackend {
  const backend = backends.get(page);
  if (!backend) throw new Error("faux moteur absent : utiliser le `test` de e2e/fixtures.ts");
  return backend;
}

/** Appels reçus par le faux moteur, éventuellement filtrés par commande. */
export async function tauriCalls(page: Page, cmd?: string): Promise<MockCall[]> {
  const calls = backendOf(page).calls;
  return cmd ? calls.filter((call) => call.cmd === cmd) : [...calls];
}

/** Configuration enregistrée, si l'interface l'a modifiée (`settings_update`). */
export async function savedConfig(page: Page): Promise<Config | undefined> {
  const backend = backendOf(page);
  return backend.callsTo("settings_update").length > 0 ? backend.config : undefined;
}

/** Envoie un évènement Tauri à l'interface, comme le ferait le Rust. */
export async function emitTauriEvent(page: Page, event: string, payload: unknown): Promise<void> {
  await page.evaluate(
    ([event, payload]) =>
      (
        window as unknown as { __TAURI_MOCK__: { emit(e: string, p: unknown): void } }
      ).__TAURI_MOCK__.emit(event as string, payload),
    [event, payload] as const,
  );
}
