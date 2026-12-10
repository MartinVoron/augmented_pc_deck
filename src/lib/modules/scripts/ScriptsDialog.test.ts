import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TileConfig } from "../../grid/defaultLayout";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import ScriptsDialog from "./ScriptsDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const scripts = [{ id: "s-1", name: "Git", command: "git", args: "status" }];
const tile: TileConfig = {
  id: "scripts-1",
  kind: "scripts",
  title: "Outils",
  size: "8x8",
  scripts,
};

let backend: FakeBackend;

function savedScripts() {
  return backend.config.layout.pages[0].tiles[0].scripts;
}

describe("ScriptsDialog", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("liste les scripts et indique l'absence de script", () => {
    render(ScriptsDialog, { tileId: "scripts-1", onclose: () => {} });
    expect(screen.getByText("git")).toBeTruthy();
    expect(screen.getByLabelText("Modifier Git")).toBeTruthy();
  });

  it("ajoute un script valide", async () => {
    render(ScriptsDialog, { tileId: "scripts-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: /Ajouter un script/ }));
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom" }), {
      target: { value: "Date" },
    });
    await fireEvent.input(screen.getByRole("textbox", { name: "Commande" }), {
      target: { value: "cmd" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await vi.waitFor(() => expect(savedScripts()?.length).toBe(2));
    expect(savedScripts()?.[1]).toMatchObject({ name: "Date", command: "cmd" });
  });

  it("ne permet pas d'enregistrer sans commande", async () => {
    render(ScriptsDialog, { tileId: "scripts-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: /Ajouter un script/ }));
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom" }), {
      target: { value: "Date" },
    });
    expect(
      (screen.getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("modifie un script existant", async () => {
    render(ScriptsDialog, { tileId: "scripts-1", onclose: () => {} });
    await fireEvent.click(screen.getByLabelText("Modifier Git"));
    const args = screen.getByRole("textbox", { name: "Arguments" }) as HTMLInputElement;
    expect(args.value).toBe("status");
    await fireEvent.input(args, { target: { value: "log" } });
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await vi.waitFor(() => expect(savedScripts()?.[0].args).toBe("log"));
    expect(savedScripts()?.length).toBe(1);
  });

  it("supprime un script", async () => {
    render(ScriptsDialog, { tileId: "scripts-1", onclose: () => {} });
    await fireEvent.click(screen.getByLabelText("Supprimer Git"));
    await vi.waitFor(() => expect(savedScripts()).toEqual([]));
  });

  it("annule la saisie sans enregistrer", async () => {
    render(ScriptsDialog, { tileId: "scripts-1", onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: /Ajouter un script/ }));
    await fireEvent.click(screen.getByRole("button", { name: /Annuler/ }));
    expect(screen.getByRole("button", { name: /Ajouter un script/ })).toBeTruthy();
    expect(backend.callsTo("config_save").length).toBe(0);
  });
});
