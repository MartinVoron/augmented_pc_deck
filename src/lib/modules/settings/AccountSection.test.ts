import { fireEvent, render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../tauri";
import AccountSection from "./AccountSection.svelte";

interface Account {
  name: string;
}

const who = createRawSnippet((account: () => Account) => ({
  render: () => `<strong>${account().name}</strong>`,
}));

const form = createRawSnippet(() => ({
  render: () => "<p>Formulaire de connexion</p>",
}));

function setup(load: () => Promise<Account | null>, disconnect = vi.fn(() => Promise.resolve())) {
  render(AccountSection<Account>, { load, disconnect, summary: who, form });
  return { disconnect };
}

describe("AccountSection", () => {
  it("vérifie le compte, puis l'affiche", async () => {
    setup(() => Promise.resolve({ name: "Martin" }));

    expect(screen.getByText("Vérification du compte…")).toBeTruthy();
    expect(await screen.findByText("Martin")).toBeTruthy();
    expect(screen.queryByText("Formulaire de connexion")).toBeNull();
  });

  it("propose de se connecter sans compte", async () => {
    setup(() => Promise.resolve(null));

    expect(await screen.findByText("Formulaire de connexion")).toBeTruthy();
  });

  it("propose de se reconnecter si le compte enregistré est refusé", async () => {
    setup(() => Promise.reject(new AppError("permission_denied", "jeton révoqué")));

    expect(await screen.findByText("Formulaire de connexion")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("jeton révoqué");
  });

  it("ne déconnecte qu'après confirmation", async () => {
    const { disconnect } = setup(() => Promise.resolve({ name: "Martin" }));

    await fireEvent.click(await screen.findByRole("button", { name: /Se déconnecter/ }));
    expect(disconnect).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.getByText("Martin")).toBeTruthy();

    await fireEvent.click(screen.getByRole("button", { name: /Se déconnecter/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(disconnect).toHaveBeenCalledOnce();
    expect(await screen.findByText("Formulaire de connexion")).toBeTruthy();
  });
});
