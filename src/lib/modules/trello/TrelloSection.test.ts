import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import { loadSettings } from "../settings/state.svelte";
import TrelloSection from "./TrelloSection.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;
let username: string | null;

beforeEach(async () => {
  username = null;
  backend = useFakeBackend({
    trello_account: () => (username ? { username, fullName: "Moi" } : null),
    trello_connect: ({ token }) => {
      if (token === "mauvais") return fail("invalid_input", "jeton refusé par Trello");
      username = "moi";
      return { username, fullName: "Moi" };
    },
    trello_disconnect: () => {
      username = null;
    },
  });
  await loadSettings();
});

async function fill(token: string) {
  await fireEvent.input(await screen.findByLabelText("Clé API"), { target: { value: "cle" } });
  await fireEvent.input(screen.getByLabelText("Jeton"), { target: { value: token } });
  await fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("TrelloSection", () => {
  it("connecte le compte avec la clé et le jeton", async () => {
    render(TrelloSection);
    await fill("secret");
    expect(backend.callsTo("trello_connect")).toContainEqual({ key: "cle", token: "secret" });
    expect(await screen.findByText(/Connecté en tant que @moi/)).toBeTruthy();
  });

  it("affiche l'erreur de Trello", async () => {
    render(TrelloSection);
    await fill("mauvais");
    expect(await screen.findByText(/jeton refusé par Trello/)).toBeTruthy();
  });

  it("garde le bouton désactivé tant que la clé ou le jeton manque", async () => {
    render(TrelloSection);
    await fireEvent.input(await screen.findByLabelText("Clé API"), { target: { value: "cle" } });
    expect(
      (screen.getByRole("button", { name: "Se connecter" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("enregistre la fréquence d'actualisation bornée", async () => {
    render(TrelloSection);
    const field = await screen.findByLabelText(/Actualiser toutes les/, { selector: "input" });
    await fireEvent.change(field, { target: { value: "99999" } });
    await vi.waitFor(() => expect(backend.config.trello?.refreshMinutes).toBeGreaterThan(1));
    expect(backend.config.trello?.refreshMinutes).toBeLessThan(99999);
  });

  it("ouvre la page des clés Trello", async () => {
    render(TrelloSection);
    await fireEvent.click(await screen.findByRole("button", { name: /Obtenir la clé/ }));
    expect(backend.callsTo("launcher_launch").length).toBe(1);
  });

  it("déconnecte le compte après confirmation", async () => {
    username = "moi";
    render(TrelloSection);
    await fireEvent.click(await screen.findByRole("button", { name: "Se déconnecter" }));
    await fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(backend.callsTo("trello_disconnect").length).toBe(1);
  });
});
