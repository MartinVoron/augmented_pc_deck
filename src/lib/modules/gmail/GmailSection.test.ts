import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUIDE_URL } from ".";
import GmailSection from "./GmailSection.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

let email: string | null;
let finishLogin: (() => void) | null;

beforeEach(() => {
  email = null;
  finishLogin = null;
  backend = useFakeBackend({
    gmail_account: () => (email ? { email } : null),
    gmail_connect: ({ clientSecret }) => {
      if (clientSecret === "mauvais") {
        return fail("invalid_input", "donnée invalide : l'identifiant OAuth est incorrect");
      }
      // La connexion attend que l'utilisateur ait fini dans le navigateur.
      return new Promise((resolve) => {
        finishLogin = () => resolve({ email: "moi@gmail.com" });
      });
    },
    gmail_disconnect: () => {
      email = null;
    },
  });
});

async function fill(secret: string) {
  await fireEvent.input(await screen.findByLabelText("ID client"), {
    target: { value: "123.apps.googleusercontent.com" },
  });
  await fireEvent.input(screen.getByLabelText("Code secret du client"), {
    target: { value: secret },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Se connecter avec Google" }));
}

describe("GmailSection", () => {
  it("attend la connexion dans le navigateur, puis affiche le compte", async () => {
    render(GmailSection);

    await fill("GOCSPX-secret");
    expect(backend.callsTo("gmail_connect")).toContainEqual({
      clientId: "123.apps.googleusercontent.com",
      clientSecret: "GOCSPX-secret",
    });
    expect(await screen.findByText(/navigateur qui vient de s'ouvrir/)).toBeTruthy();

    finishLogin!();
    expect(await screen.findByText("moi@gmail.com")).toBeTruthy();
  });

  it("explique un identifiant refusé", async () => {
    render(GmailSection);

    await fill("mauvais");

    expect((await screen.findByRole("alert")).textContent).toContain("identifiant OAuth");
  });

  it("ouvre le guide de création de l'identifiant", async () => {
    render(GmailSection);

    await fireEvent.click(await screen.findByRole("button", { name: "Guide pas à pas" }));

    expect(backend.callsTo("launcher_launch")).toContainEqual({ target: GUIDE_URL, args: "" });
  });
});

describe("GmailSection, compte connecté", () => {
  it("se reconnecte avec l'identifiant enregistré", async () => {
    email = "moi@gmail.com";
    render(GmailSection);

    await fireEvent.click(await screen.findByRole("button", { name: "Se reconnecter" }));

    expect(backend.callsTo("gmail_connect")).toContainEqual({ clientId: "", clientSecret: "" });
  });
});
